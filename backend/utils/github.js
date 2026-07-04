const extractRepoInfo = (url) => {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'github.com') return null;
    
    // e.g. /username/repo
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    
    return {
      owner: parts[0],
      repo: parts[1].replace('.git', '')
    };
  } catch (err) {
    return null;
  }
};

const verifyAndFetchRepo = async (token, owner, repo) => {
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'FOMO-App'
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch repo: ${response.statusText}`);
  }

  const data = await response.json();
  return {
    stars: data.stargazers_count,
    forks: data.forks_count,
    openIssues: data.open_issues_count,
    name: data.name,
    owner: data.owner.login
  };
};

const inviteCollaborator = async (token, owner, repo, targetGithubUsername) => {
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/collaborators/${targetGithubUsername}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'FOMO-App'
    }
  });

  if (!response.ok && response.status !== 201 && response.status !== 204) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `GitHub API error: ${response.status}`);
  }

  // 201 Created -> invite sent. 204 No Content -> already a collaborator
  return true;
};

module.exports = {
  extractRepoInfo,
  verifyAndFetchRepo,
  inviteCollaborator
};
