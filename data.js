window.DEFAULT_PORTFOLIO_DATA = {
  profile: {
    name: "Kartik Jalonha",
    role: "BCA Undergraduate · Core Foundations",
    tagline: "Developing strong fundamentals in Python, SQL, Git, and Linux through structured practice and projects.",
    about: [
      "I am a third-year Bachelor of Computer Applications (BCA) student building a disciplined foundation in software development from the ground up.",
      "My current focus is mastering Python, SQL, Git, and Linux—prioritizing clean problem-solving, version control, and real, documented builds before specializing further."
    ],
    github: "https://github.com/kartikjalonha",
    linkedin: "https://www.linkedin.com/in/kartikjalonha/",
    twitter: "https://x.com/itz_kk_0108",
    instagram: "https://www.instagram.com/itz_kk_0108/",
    email: "kartikjalonha@gmail.com"
  },
  githubSync: {
    repo: "kartikjalonha/dev-portfolio",
    branch: "main",
    lastSyncedAt: "",
    syncedCommitCount: 0
  },
  foundation: [
    {
      id: "python",
      name: "Python",
      topics: [
        { id: "py-1", label: "Variables, types & input/output", path: "python/01-variables", done: false },
        { id: "py-2", label: "Conditionals & loops", path: "python/02-loops", done: false },
        { id: "py-3", label: "Functions & scope", path: "python/03-functions", done: false },
        { id: "py-4", label: "Lists, dicts, sets & tuples", path: "python/04-collections", done: false },
        { id: "py-5", label: "Strings, files & JSON handling", path: "python/05-files-json", done: false },
        { id: "py-6", label: "Error handling & modules", path: "python/06-errors-modules", done: false },
        { id: "py-7", label: "Object-Oriented Programming (OOP)", path: "python/07-oop", done: false },
        { id: "py-8", label: "APIs (requests) & virtual environments", path: "python/08-apis", done: false }
      ]
    },
    {
      id: "sql",
      name: "SQL",
      topics: [
        { id: "sql-1", label: "SELECT, WHERE & ORDER BY", path: "sql/01-select-where", done: false },
        { id: "sql-2", label: "Aggregations, GROUP BY & HAVING", path: "sql/02-groupby", done: false },
        { id: "sql-3", label: "INNER, LEFT & multi-table JOINs", path: "sql/03-joins", done: false },
        { id: "sql-4", label: "Subqueries & CTEs", path: "sql/04-subqueries-ctes", done: false },
        { id: "sql-5", label: "Tables, keys & schema design", path: "sql/05-schema-design", done: false },
        { id: "sql-6", label: "Python + SQLite integration", path: "sql/06-python-sqlite", done: false }
      ]
    },
    {
      id: "git",
      name: "Git",
      topics: [
        { id: "git-1", label: "init, status, add, commit & log", path: "git/01-basics", done: false },
        { id: "git-2", label: "Branching & switching workflows", path: "git/02-branches", done: false },
        { id: "git-3", label: "Merging & resolving conflicts", path: "git/03-merge-conflicts", done: false },
        { id: "git-4", label: ".gitignore, remotes & pull requests", path: "git/04-github-workflow", done: false }
      ]
    },
    {
      id: "linux",
      name: "Linux",
      topics: [
        { id: "linux-1", label: "Shell navigation, files, grep & pipes", path: "linux/01-navigation-pipes", done: false },
        { id: "linux-2", label: "File permissions (chmod, chown) & users", path: "linux/02-permissions", done: false },
        { id: "linux-3", label: "Processes & system services", path: "linux/03-processes-services", done: false },
        { id: "linux-4", label: "Packages, SSH & basic Bash scripts", path: "linux/04-bash-ssh", done: false }
      ]
    }
  ],
  projects: [],
  logs: [
    {
      id: "log-1",
      message: "Started core foundations: Python, SQL, Git, and Linux.",
      topic: "Foundations",
      date: new Date().toISOString().slice(0, 10)
    }
  ]
};
