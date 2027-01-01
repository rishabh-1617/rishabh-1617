import { readFile, writeFile, mkdir } from 'node:fs/promises';

const here = new URL('./', import.meta.url);
const { username } = JSON.parse(await readFile(new URL('config.json', here)));
await mkdir(new URL('data/', here), { recursive: true });

const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN: skipping fetch. Cards will use sample data.'); process.exit(0); }

const query = `query($login:String!,$after:String){ user(login:$login){
  followers{totalCount} pullRequests{totalCount} issues{totalCount}
  contributionsCollection{ totalCommitContributions
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }
  repositories(first:100,after:$after,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){
    totalCount pageInfo{hasNextPage endCursor}
    nodes{ stargazerCount languages(first:20){ edges{ size node{ name color } } } } } } }`;

let after = null, user, stars = 0;
const languages = {};
do {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables: { login: username, after } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  user = json.data.user;
  for (const r of user.repositories.nodes) {
    stars += r.stargazerCount;
    for (const { size, node } of r.languages.edges) {
      languages[node.name] ??= { name: node.name, size: 0 };
      languages[node.name].size += size;
    }
  }
  after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
} while (after);

const cc = user.contributionsCollection;
await writeFile(new URL('data/github.json', here), JSON.stringify({
  commits: cc.totalCommitContributions,
  prs: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  stars,
  repos: user.repositories.totalCount,
  followers: user.followers.totalCount,
  total: cc.contributionCalendar.totalContributions,
  days: cc.contributionCalendar.weeks.flatMap(w => w.contributionDays.map(d => ({ date: d.date, count: d.contributionCount }))),
  languages: Object.values(languages).sort((a, b) => b.size - a.size),
}, null, 1));
console.log('Saved profile/data/github.json');
