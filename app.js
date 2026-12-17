(() => {
  const STORAGE_KEY = "kartik_dev_portfolio_v19";
  const SYNC_CACHE_MS = 15 * 1000;
  const IS_LOCAL_HOST =
    ["localhost", "127.0.0.1", ""].includes(window.location.hostname) ||
    window.location.protocol === "file:";
  const ALLOW_LOCAL_EDIT =
    IS_LOCAL_HOST && new URLSearchParams(window.location.search).has("edit");
  let state = structuredClone(window.DEFAULT_PORTFOLIO_DATA);
  let activeFilter = "All";
  let visitorMode = !ALLOW_LOCAL_EDIT;
  let enteredPreviewFromEdit = false;

  const els = {
    syncStatusText: document.getElementById("syncStatusText"),
    modeToggleBtn: document.getElementById("modeToggleBtn"),
    modeLabel: document.getElementById("modeLabel"),
    exitPreviewBtn: document.getElementById("exitPreviewBtn"),
    openPushBtn: document.getElementById("openPushBtn"),
    addProjectQuickBtn: document.getElementById("addProjectQuickBtn"),
    addLogQuickBtn: document.getElementById("addLogQuickBtn"),
    editProfileBtn: document.getElementById("editProfileBtn"),
    profileName: document.getElementById("profileName"),
    profileRole: document.getElementById("profileRole"),
    profileTagline: document.getElementById("profileTagline"),
    aboutParagraphs: document.getElementById("aboutParagraphs"),
    foundationPct: document.getElementById("foundationPct"),
    foundationBar: document.getElementById("foundationBar"),
    foundationSub: document.getElementById("foundationSub"),
    foundationGrid: document.getElementById("foundationGrid"),
    projectFilters: document.getElementById("projectFilters"),
    projectsGrid: document.getElementById("projectsGrid"),
    activityList: document.getElementById("activityList"),
    socialLinks: document.getElementById("socialLinks"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    importJsonInput: document.getElementById("importJsonInput"),
    resetDataBtn: document.getElementById("resetDataBtn"),
    pushModal: document.getElementById("pushModal"),
    closePushModal: document.getElementById("closePushModal"),
    tabProject: document.getElementById("tabProject"),
    tabLog: document.getElementById("tabLog"),
    projectForm: document.getElementById("projectForm"),
    logForm: document.getElementById("logForm"),
    profileModal: document.getElementById("profileModal"),
    closeProfileModal: document.getElementById("closeProfileModal"),
    profileForm: document.getElementById("profileForm"),
    emailModal: document.getElementById("emailModal"),
    closeEmailModal: document.getElementById("closeEmailModal"),
    emailDisplayText: document.getElementById("emailDisplayText"),
    copyEmailBtn: document.getElementById("copyEmailBtn"),
    gmailActionLink: document.getElementById("gmailActionLink"),
    mailtoActionLink: document.getElementById("mailtoActionLink"),
    toast: document.getElementById("toast")
  };

  function mergeWithDefaults(loaded) {
    const base = structuredClone(window.DEFAULT_PORTFOLIO_DATA);
    if (!loaded || typeof loaded !== "object") return base;
    return {
      profile: { ...base.profile, ...(loaded.profile || {}) },
      githubSync: { ...base.githubSync, ...(loaded.githubSync || {}) },
      foundation: Array.isArray(loaded.foundation) ? loaded.foundation : base.foundation,
      projects: Array.isArray(loaded.projects) ? loaded.projects : base.projects,
      logs: Array.isArray(loaded.logs) ? loaded.logs : base.logs
    };
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  async function loadState() {
    if (IS_LOCAL_HOST) {
      try {
        const res = await fetch("/api/data", { cache: "no-store" });
        if (res.ok) {
          const serverData = await res.json();
          if (serverData && serverData.profile && serverData.profile.name) {
            state = mergeWithDefaults(serverData);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            return;
          }
        }
      } catch (_) {
        // Fallback below
      }

      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          state = mergeWithDefaults(JSON.parse(saved));
          return;
        } catch (_) {
          state = structuredClone(window.DEFAULT_PORTFOLIO_DATA);
        }
      }
    }

    // Public static host (GitHub Pages): load published snapshot read-only
    try {
      const staticRes = await fetch("./portfolio-data.json", { cache: "no-store" });
      if (staticRes.ok) {
        const staticData = await staticRes.json();
        if (staticData && staticData.profile && staticData.profile.name) {
          state = mergeWithDefaults(staticData);
          return;
        }
      }
    } catch (_) {
      // Fallback to data.js defaults
    }
  }

  async function saveState(toastMsg) {
    if (!IS_LOCAL_HOST) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    try {
      await fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      });
    } catch (_) {
      // Static host without server.py
    }
    renderAll();
    if (toastMsg) showToast(toastMsg);
  }

  function cleanRepoSlug(raw) {
    return String(raw || "")
      .trim()
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/^\/+|\/+$/g, "");
  }

  async function syncFromGitHub(force = false) {
    const repo = cleanRepoSlug(state.githubSync && state.githubSync.repo);
    if (!repo || !repo.includes("/")) {
      if (force) showToast("Set username/repo in GitHub Sync first");
      return;
    }

    const last = state.githubSync.lastSyncedAt ? Date.parse(state.githubSync.lastSyncedAt) : 0;
    if (!force && last && Date.now() - last < SYNC_CACHE_MS) {
      return;
    }

    const branch = (state.githubSync.branch || "main").trim() || "main";
    try {
      const [treeRes, commitsRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`),
        fetch(`https://api.github.com/repos/${repo}/commits?sha=${encodeURIComponent(branch)}&per_page=10`)
      ]);

      if (!treeRes.ok) {
        if (treeRes.status === 404 || treeRes.status === 409) {
          state.githubSync.repo = repo;
          state.githubSync.branch = branch;
          state.githubSync.emptyRepo = true;
          state.githubSync.lastSyncedAt = new Date().toISOString();
          if (IS_LOCAL_HOST) {
            await saveState(force ? `Connected ${repo} (empty — ready for first push)` : "");
          } else {
            renderAll();
          }
          return;
        }
        if (force) showToast(`GitHub sync failed (${treeRes.status}) — check public repo & branch`);
        return;
      }
      state.githubSync.emptyRepo = false;

      const treeData = await treeRes.json();
      const files = (treeData.tree || [])
        .filter((entry) => entry.type === "blob")
        .map((entry) => entry.path.toLowerCase());

      let matchedCount = 0;
      for (const skill of state.foundation) {
        for (const topic of skill.topics) {
          if (!topic.path) continue;
          const prefix = topic.path.toLowerCase() + "/";
          const hasFiles = files.some((p) => p.startsWith(prefix) || p === topic.path.toLowerCase());
          if (hasFiles) {
            topic.done = true;
            topic.repoUrl = `https://github.com/${repo}/tree/${encodeURIComponent(branch)}/${topic.path}`;
            matchedCount += 1;
          }
        }
      }

      if (commitsRes.ok) {
        const commits = await commitsRes.json();
        const manualLogs = state.logs.filter((l) => !String(l.id).startsWith("gh-"));
        const commitLogs = (Array.isArray(commits) ? commits : []).map((c) => {
          const msg = (c.commit && c.commit.message ? c.commit.message.split("\n")[0] : "Committed update");
          const isoDate =
            c.commit && c.commit.author && c.commit.author.date
              ? c.commit.author.date.slice(0, 10)
              : new Date().toISOString().slice(0, 10);
          return {
            id: `gh-${c.sha}`,
            message: msg,
            topic: "GitHub Push",
            date: isoDate,
            url: c.html_url
          };
        });
        state.logs = [...commitLogs, ...manualLogs];
        state.githubSync.syncedCommitCount = commitLogs.length;
      }

      state.githubSync.repo = repo;
      state.githubSync.branch = branch;
      state.githubSync.lastSyncedAt = new Date().toISOString();
      if (IS_LOCAL_HOST) {
        await saveState(force ? `Synced ${matchedCount} subtopics from ${repo}` : "");
      } else {
        renderAll();
      }
    } catch (_) {
      if (force) showToast("Network error while contacting GitHub API");
    }
  }

  function renderProfile() {
    els.profileName.textContent = state.profile.name;
    els.profileRole.textContent = state.profile.role;
    els.profileTagline.textContent = state.profile.tagline;

    const paragraphs = Array.isArray(state.profile.about)
      ? state.profile.about
      : String(state.profile.about || "").split(/\n\s*\n/).filter(Boolean);
    els.aboutParagraphs.innerHTML = paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");

    const allTopics = state.foundation.flatMap((s) => s.topics);
    const doneTopics = allTopics.filter((t) => t.done).length;
    const pct = allTopics.length ? Math.round((doneTopics / allTopics.length) * 100) : 0;
    els.foundationPct.textContent = `${pct}%`;
    els.foundationBar.style.width = `${pct}%`;
    els.foundationSub.textContent = `${doneTopics} of ${allTopics.length} topics completed`;

    if (state.githubSync && state.githubSync.repo) {
      if (state.githubSync.emptyRepo) {
        els.syncStatusText.textContent = `Repo: ${state.githubSync.repo} (connected · ready for first push)`;
      } else {
        const when = state.githubSync.lastSyncedAt
          ? new Date(state.githubSync.lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "pending";
        els.syncStatusText.textContent = `Repo: ${state.githubSync.repo} (${when})`;
      }
    } else {
      els.syncStatusText.textContent = "GitHub Sync: not connected";
    }
  }

  function renderSocials() {
    const items = [];
    if (state.profile.github) {
      items.push(`
        <a class="social-link" href="${escapeAttr(state.profile.github)}" target="_blank" rel="noopener" aria-label="GitHub" title="GitHub">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55v-2.1c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11.02 11.02 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.18c0 .31.21.67.79.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>
        </a>
      `);
    }
    if (state.profile.linkedin) {
      items.push(`
        <a class="social-link" href="${escapeAttr(state.profile.linkedin)}" target="_blank" rel="noopener" aria-label="LinkedIn" title="LinkedIn">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z"/></svg>
        </a>
      `);
    }
    if (state.profile.twitter) {
      items.push(`
        <a class="social-link" href="${escapeAttr(state.profile.twitter)}" target="_blank" rel="noopener" aria-label="X (Twitter)" title="X (Twitter)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
        </a>
      `);
    }
    if (state.profile.instagram) {
      items.push(`
        <a class="social-link" href="${escapeAttr(state.profile.instagram)}" target="_blank" rel="noopener" aria-label="Instagram" title="Instagram">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z"/></svg>
        </a>
      `);
    }
    if (state.profile.email) {
      items.push(`
        <button id="openEmailModalBtn" type="button" class="social-link" style="background:none;border:none;padding:0;cursor:pointer;" aria-label="Email" title="Email: ${escapeAttr(state.profile.email)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z"/></svg>
        </button>
      `);
    }
    els.socialLinks.innerHTML = items.join("");
    const emailBtn = document.getElementById("openEmailModalBtn");
    if (emailBtn) {
      emailBtn.addEventListener("click", () => {
        els.emailDisplayText.textContent = state.profile.email;
        els.gmailActionLink.href = `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(state.profile.email)}`;
        els.mailtoActionLink.href = `mailto:${state.profile.email}`;
        els.emailModal.hidden = false;
      });
    }
  }

  function renderFoundations() {
    els.foundationGrid.innerHTML = state.foundation
      .map((skill) => {
        const doneCount = skill.topics.filter((t) => t.done).length;
        return `
          <article id="skill-${escapeAttr(skill.id)}" class="skill-block skill-accent-${escapeAttr(skill.id)}">
            <div class="skill-head">
              <h3>${escapeHtml(skill.name)}</h3>
              <span class="mono muted small edit-only" style="margin:0;">${doneCount}/${skill.topics.length}</span>
            </div>
            <ul class="topic-list">
              ${skill.topics
                .map(
                  (topic) => `
                <li class="topic-item ${topic.done ? "done" : ""}">
                  <input
                    type="checkbox"
                    id="topic-${topic.id}"
                    data-skill="${skill.id}"
                    data-topic="${topic.id}"
                    ${topic.done ? "checked" : ""}
                  />
                  <label for="topic-${topic.id}">${escapeHtml(topic.label)}</label>
                  ${
                    topic.repoUrl
                      ? `<a class="topic-link" href="${escapeAttr(topic.repoUrl)}" target="_blank" rel="noopener">Code &nearr;</a>`
                      : ""
                  }
                </li>
              `
                )
                .join("")}
            </ul>
          </article>
        `;
      })
      .join("");
  }

  function renderProjects() {
    const categories = ["All", "Python", "SQL", "Git", "Linux"];
    els.projectFilters.innerHTML = categories
      .map(
        (cat) => `
        <button
          type="button"
          class="filter-btn ${activeFilter === cat ? "active" : ""}"
          data-filter="${cat}"
        >${cat}</button>
      `
      )
      .join("");

    const visible =
      activeFilter === "All"
        ? state.projects
        : state.projects.filter((p) => p.category === activeFilter);

    if (!visible.length) {
      const emptyMsg = state.projects.length === 0
        ? (visitorMode
            ? "No projects published yet—currently focused on core foundations."
            : "No projects added yet. Click <strong>+ Add project</strong> when you build your first one.")
        : `No projects in <strong>${escapeHtml(activeFilter)}</strong> yet.`;
      els.projectsGrid.innerHTML = `
        <div class="project-row">
          <p class="muted" style="margin: 0;">${emptyMsg}</p>
        </div>
      `;
      return;
    }

    els.projectsGrid.innerHTML = visible
      .map((proj) => {
        const links = [
          proj.repo ? `<a href="${escapeAttr(proj.repo)}" target="_blank" rel="noopener">GitHub &nearr;</a>` : "",
          proj.demo ? `<a href="${escapeAttr(proj.demo)}" target="_blank" rel="noopener">Live &nearr;</a>` : ""
        ]
          .filter(Boolean)
          .join("");

        return `
          <article class="project-row">
            <div class="project-top">
              <h3>${escapeHtml(proj.title)}</h3>
              <span class="status-text mono">${escapeHtml(proj.status)}</span>
            </div>
            <p class="project-desc">${escapeHtml(proj.desc)}</p>
            <div class="project-bottom">
              <div class="tag-row">
                ${(proj.tags || []).map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`).join("")}
              </div>
              <div class="project-actions">
                ${links}
                <button
                  type="button"
                  class="delete-btn edit-only"
                  data-delete-project="${proj.id}"
                >Remove</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderActivity() {
    if (!state.logs.length) {
      els.activityList.innerHTML = `<li class="muted small">No entries yet.</li>`;
      return;
    }

    els.activityList.innerHTML = state.logs
      .slice(0, 14)
      .map(
        (log) => `
        <li class="log-item">
          <span class="log-date mono">${escapeHtml(log.date)}</span>
          <div>
            ${
              log.url
                ? `<a class="social-link" href="${escapeAttr(log.url)}" target="_blank" rel="noopener" style="display:inline; color: var(--heading);">${escapeHtml(log.message)} &nearr;</a>`
                : `<span>${escapeHtml(log.message)}</span>`
            }
            <span class="log-topic mono">${escapeHtml(log.topic)}</span>
          </div>
          <button type="button" class="delete-btn edit-only" data-delete-log="${log.id}">Remove</button>
        </li>
      `
      )
      .join("");
  }

  function renderAll() {
    if (!ALLOW_LOCAL_EDIT) {
      visitorMode = true;
    }
    document.body.classList.toggle("visitor-mode", visitorMode);
    if (els.exitPreviewBtn) {
      els.exitPreviewBtn.hidden = !(ALLOW_LOCAL_EDIT && enteredPreviewFromEdit && visitorMode);
    }
    renderProfile();
    renderSocials();
    renderFoundations();
    renderProjects();
    renderActivity();
  }

  function openPushModal(defaultTab = "project") {
    els.pushModal.hidden = false;
    const isProject = defaultTab === "project";
    els.tabProject.classList.toggle("active", isProject);
    els.tabLog.classList.toggle("active", !isProject);
    els.projectForm.hidden = !isProject;
    els.logForm.hidden = isProject;
  }

  function openProfileModal() {
    document.getElementById("profName").value = state.profile.name || "";
    document.getElementById("profRole").value = state.profile.role || "";
    document.getElementById("profTagline").value = state.profile.tagline || "";
    const aboutArr = Array.isArray(state.profile.about)
      ? state.profile.about
      : [String(state.profile.about || "")];
    document.getElementById("profAbout").value = aboutArr.join("\n\n");
    document.getElementById("profGithub").value = state.profile.github || "";
    document.getElementById("profLinkedin").value = state.profile.linkedin || "";
    document.getElementById("profTwitter").value = state.profile.twitter || "";
    document.getElementById("profInstagram").value = state.profile.instagram || "";
    document.getElementById("profEmail").value = state.profile.email || "";
    els.profileModal.hidden = false;
  }

  els.modeToggleBtn.addEventListener("click", () => {
    enteredPreviewFromEdit = true;
    visitorMode = true;
    renderAll();
    showToast("Public preview active");
  });

  if (els.exitPreviewBtn) {
    els.exitPreviewBtn.addEventListener("click", () => {
      enteredPreviewFromEdit = false;
      visitorMode = false;
      renderAll();
      showToast("Edit Mode active");
    });
  }

  els.openPushBtn.addEventListener("click", () => openPushModal("project"));
  els.addProjectQuickBtn.addEventListener("click", () => openPushModal("project"));
  els.addLogQuickBtn.addEventListener("click", () => openPushModal("log"));
  els.closePushModal.addEventListener("click", () => {
    els.pushModal.hidden = true;
  });

  els.tabProject.addEventListener("click", () => openPushModal("project"));
  els.tabLog.addEventListener("click", () => openPushModal("log"));

  els.editProfileBtn.addEventListener("click", openProfileModal);
  els.closeProfileModal.addEventListener("click", () => {
    els.profileModal.hidden = true;
  });

  els.closeEmailModal.addEventListener("click", () => {
    els.emailModal.hidden = true;
  });

  els.emailModal.addEventListener("click", (e) => {
    if (e.target === els.emailModal) {
      els.emailModal.hidden = true;
    }
  });

  els.copyEmailBtn.addEventListener("click", async () => {
    const email = state.profile.email || "";
    try {
      await navigator.clipboard.writeText(email);
      showToast(`Copied ${email}`);
    } catch (_) {
      showToast(email);
    }
  });

  els.foundationGrid.addEventListener("change", (e) => {
    const input = e.target;
    if (visitorMode || input.type !== "checkbox") return;
    const skill = state.foundation.find((s) => s.id === input.dataset.skill);
    const topic = skill && skill.topics.find((t) => t.id === input.dataset.topic);
    if (!topic) return;
    topic.done = input.checked;
    if (topic.done) {
      state.logs.unshift({
        id: `log-${Date.now()}`,
        message: `Completed ${skill.name}: ${topic.label}`,
        topic: skill.name,
        date: new Date().toISOString().slice(0, 10)
      });
    }
    saveState(topic.done ? `Updated ${skill.name}` : "Milestone unchecked");
  });

  els.projectFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    renderProjects();
  });

  els.projectsGrid.addEventListener("click", (e) => {
    const del = e.target.closest("[data-delete-project]");
    if (!del || visitorMode) return;
    state.projects = state.projects.filter((p) => p.id !== del.dataset.deleteProject);
    saveState("Project removed");
  });

  els.activityList.addEventListener("click", (e) => {
    const del = e.target.closest("[data-delete-log]");
    if (!del || visitorMode) return;
    state.logs = state.logs.filter((l) => l.id !== del.dataset.deleteLog);
    saveState("Log entry removed");
  });

  els.projectForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("projTitle").value.trim();
    const category = document.getElementById("projCategory").value;
    const status = document.getElementById("projStatus").value;
    const desc = document.getElementById("projDesc").value.trim();
    const tagsRaw = document.getElementById("projTags").value;
    const repo = document.getElementById("projRepo").value.trim();
    const demo = document.getElementById("projDemo").value.trim();
    const tags = tagsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    state.projects.unshift({
      id: `proj-${Date.now()}`,
      title,
      category,
      status,
      desc,
      tags: tags.length ? tags : [category],
      repo,
      demo
    });

    state.logs.unshift({
      id: `log-${Date.now()}`,
      message: `Added project: ${title} (${status})`,
      topic: category,
      date: new Date().toISOString().slice(0, 10)
    });

    els.projectForm.reset();
    els.pushModal.hidden = true;
    saveState(`Added "${title}"`);
  });

  els.logForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const message = document.getElementById("logMessage").value.trim();
    const topic = document.getElementById("logTopic").value;

    state.logs.unshift({
      id: `log-${Date.now()}`,
      message,
      topic,
      date: new Date().toISOString().slice(0, 10)
    });

    els.logForm.reset();
    els.pushModal.hidden = true;
    saveState("Log entry saved");
  });

  els.profileForm.addEventListener("submit", (e) => {
    e.preventDefault();
    state.profile.name = document.getElementById("profName").value.trim();
    state.profile.role = document.getElementById("profRole").value.trim();
    state.profile.tagline = document.getElementById("profTagline").value.trim();
    state.profile.about = document
      .getElementById("profAbout")
      .value.split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    state.profile.github = document.getElementById("profGithub").value.trim();
    state.profile.linkedin = document.getElementById("profLinkedin").value.trim();
    state.profile.twitter = document.getElementById("profTwitter").value.trim();
    state.profile.instagram = document.getElementById("profInstagram").value.trim();
    state.profile.email = document.getElementById("profEmail").value.trim();
    els.profileModal.hidden = true;
    saveState("Profile updated");
  });

  els.exportJsonBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-data.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported portfolio-data.json");
  });

  els.importJsonInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed && parsed.foundation && parsed.projects) {
        state = mergeWithDefaults(parsed);
        saveState("Imported portfolio JSON");
      } else {
        showToast("Invalid portfolio JSON format");
      }
    } catch (_) {
      showToast("Could not read JSON file");
    }
    e.target.value = "";
  });

  els.resetDataBtn.addEventListener("click", () => {
    state = structuredClone(window.DEFAULT_PORTFOLIO_DATA);
    saveState("Reset to defaults");
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  document.addEventListener("pointermove", (e) => {
    document.documentElement.style.setProperty("--mx", `${e.clientX}px`);
    document.documentElement.style.setProperty("--my", `${e.clientY}px`);
  });

  document.querySelectorAll(".jump-pill").forEach((link) => {
    link.addEventListener("click", (e) => {
      const targetId = link.getAttribute("href").slice(1);
      const card = document.getElementById(targetId);
      if (!card) return;
      e.preventDefault();
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.remove("skill-focus");
      void card.offsetWidth;
      card.classList.add("skill-focus");
      setTimeout(() => card.classList.remove("skill-focus"), 1400);
    });
  });

  const navLinks = Array.from(document.querySelectorAll(".side-nav a"));
  const sections = navLinks
    .map((a) => document.getElementById(a.getAttribute("href").slice(1)))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            navLinks.forEach((a) =>
              a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`)
            );
          }
        }
      },
      { rootMargin: "-30% 0px -55% 0px" }
    );
    sections.forEach((sec) => obs.observe(sec));
  }

  loadState().then(async () => {
    renderAll();
    await syncFromGitHub(false);
  });
})();
