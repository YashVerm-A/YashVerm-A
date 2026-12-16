#!/usr/bin/env node
// Fetches public GitHub profile data with the GraphQL API and saves it to
// profile/data/github.json. Requires GITHUB_TOKEN. Without a token it prints a
// note and exits 0 so render.mjs can fall back to labelled sample data.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const OUT_PATH = path.join(__dirname, 'data', 'github.json');

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN set - skipping GitHub fetch. Cards will use sample data until the next fetch with a token.');
  process.exit(0);
}

const QUERY = `
  query ProfileData($login: String!) {
    user(login: $login) {
      login
      name
      followers {
        totalCount
      }
      repositories(
        privacy: PUBLIC
        first: 100
        ownerAffiliations: OWNER
        isFork: false
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        totalCount
        nodes {
          name
          url
          description
          stargazerCount
          primaryLanguage {
            name
          }
          languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
              }
            }
          }
        }
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
      }
    }
  }
`;

async function main() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const login = config.username;
  if (!login) throw new Error('profile/config.json is missing "username"');

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetch',
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`GitHub GraphQL API returned HTTP ${response.status}: ${text.slice(0, 300)}`);
  }

  const payload = await response.json();
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    throw new Error(`GitHub GraphQL API error: ${payload.errors.map((e) => e.message).join('; ')}`);
  }

  const user = payload.data?.user;
  if (!user) throw new Error(`GitHub user "${login}" was not found`);

  const repos = user.repositories.nodes ?? [];
  const languageTotals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      languageTotals.set(name, (languageTotals.get(name) ?? 0) + (edge.size ?? 0));
    }
  }

  const languages = [...languageTotals.entries()]
    .map(([name, size]) => ({ name, size }))
    .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));

  const stars = repos.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);
  const collection = user.contributionsCollection;
  const calendar = collection.contributionCalendar;

  const data = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    name: user.name ?? null,
    followers: user.followers.totalCount,
    commits: collection.totalCommitContributions,
    pullRequests: collection.totalPullRequestContributions,
    issues: collection.totalIssueContributions,
    stars,
    repos: user.repositories.totalCount,
    totalContributions: calendar.totalContributions,
    calendar: {
      weeks: calendar.weeks.map((week) =>
        week.contributionDays.map((day) => ({
          date: day.date,
          count: day.contributionCount,
        })),
      ),
    },
    languages,
    repositories: repos.map((repo) => ({
      name: repo.name,
      url: repo.url,
      description: repo.description ?? null,
      stars: repo.stargazerCount,
      primaryLanguage: repo.primaryLanguage?.name ?? null,
      languages: (repo.languages?.edges ?? []).map((edge) => ({
        name: edge.node.name,
        size: edge.size,
      })),
    })),
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(data, null, 2)}\n`);

  const days = data.calendar.weeks.flat().length;
  const bytes = languages.reduce((sum, lang) => sum + lang.size, 0);
  console.log(
    `Saved ${path.relative(ROOT, OUT_PATH)}: ${data.repos} public repos, ${data.followers} followers, ` +
      `${days} calendar days (${data.totalContributions} contributions), ${data.commits} commits, ` +
      `${data.pullRequests} PRs, ${data.issues} issues, ${data.stars} stars, ` +
      `${languages.length} languages (${bytes} bytes).`,
  );
}

main().catch((error) => {
  console.error(`GitHub fetch failed: ${error.message}`);
  process.exit(1);
});
