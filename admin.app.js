(function() {
  function showFatalError(msg) {
    document.body.innerHTML = '';
    const errDiv = document.createElement('div');
    errDiv.style = "color:#c00;font-size:1.4em;margin:32px;";
    errDiv.innerText = "FATAL ERROR: " + msg;
    document.body.appendChild(errDiv);
    console.error("FATAL ERROR:", msg);
  }

  function waitForSupabase(callback) {
    if (window.supabase && window.supabase.createClient) {
      callback(window.supabase.createClient(
        'https://cgxjqsbrditbteqhdyus.supabase.co',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNneGpxc2JyZGl0YnRlcWhkeXVzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTExMTY1ODEsImV4cCI6MjA2NjY5MjU4MX0.xUDy5ic-r52kmRtocdcW8Np9-lczjMZ6YKPXc03rIG4',
        { auth: { storageKey: 'sb-quiz-admin-login' } }   // same session name as auth-guard.js and login.html
      ));
    } else {
      setTimeout(() => waitForSupabase(callback), 30);
    }
  }

  waitForSupabase(function(supabaseClient) {
    try {

      const CANVAS_W = 360, CANVAS_H = 640;

      // UPDATED: New coordinate system based on background images
      const BLOCK_TYPES = [
        // Default coordinates for 2.png
        { type: "title", label: "Title", w: 275, h: 60, x: 42, y: 214, size: 18, align: "left", color: "#ffffff", maxlen: 200, bold: true },
        { type: "desc", label: "Description", w: 275, h: 186, x: 42, y: 283, size: 14, align: "left", color: "#ffffff", maxlen: 1000, bold: true },
        { type: "question", label: "Question", w: 294, h: 60, x: 31, y: 109, size: 18, align: "left", color: "#ffffff", maxlen: 200, bold: true }
      ];

      // UPDATED: Coordinate presets for different background types
      const COORDINATE_PRESETS = {
        // 2.png - Landing page
        "2": {
          "title": { w: 275, h: 34, x: 42, y: 212 },
          "desc": { w: 275, h: 297, x: 42, y: 259 }
        },
        // 3a.png to 3h.png - Quiz pages
        "3a": {
          "question": { w: 294, h: 60, x: 31, y: 109 },
          "answerA": { w: 294, h: 60, x: 31, y: 180 },
          "answerB": { w: 294, h: 60, x: 31, y: 248 },
          "answerC": { w: 294, h: 60, x: 31, y: 318 },
          "answerD": { w: 294, h: 60, x: 31, y: 387 }
        },
        // 4.png - Results page
        "4": {
          "title": { w: 294, h: 272, x: 31, y: 114 },
          "desc": { w: 294, h: 272, x: 31, y: 114 }
        },
        // 5a.png to 5d.png - Additional pages
        "5a": {
          "title": { w: 275, h: 34, x: 42, y: 212 },
          "desc": { w: 275, h: 297, x: 42, y: 259 }
        },
        // 6.png - Final page
        "6": {
          "title": { w: 275, h: 68, x: 42, y: 214 }
        }
      };

      // Helper function to detect background type and get appropriate coordinates
      function getCoordinatesForBackground(bgPath, blockType) {
        if (!bgPath) return null;
        
        const filename = bgPath.replace('static/', '').replace('.png', '');
        
        // Check for exact matches first
        if (COORDINATE_PRESETS[filename] && COORDINATE_PRESETS[filename][blockType]) {
          return COORDINATE_PRESETS[filename][blockType];
        }
        
        // Check for pattern matches (3a-3h, 5a-5d)
        if (filename.match(/^3[a-h]$/)) {
          return COORDINATE_PRESETS["3a"][blockType];
        }
        if (filename.match(/^5[a-d]$/)) {
          return COORDINATE_PRESETS["5a"][blockType];
        }
        
        return null;
      }

      let quizzes = [];
      let supabaseQuizzes = [];
      let currentQuizIdx = 0;
      let selectedPageIdx = 0;
      let selectedBlockIdx = -1;

      // Drawer state — opens automatically on first block click.
      // Once user closes it (X button), it stays closed until they
      // manually click the "⚙ Block Settings" button in the panel.
      let drawerOpen = false;
      let drawerDismissed = false;

      // Module-level drag state — must live outside attachCanvasEvents
      // so they are NOT reset when renderApp() re-creates the DOM.
      let dragIdx = -1;
      let dragResizing = false;
      let dragStartX = 0, dragStartY = 0;
      let dragStartBlock = null;
      
      // Add debounce for text input to prevent lag
      let textInputTimeout = null;

      function blankQuiz() {
        return {
          id: "",
          title: "",
          pages: []
        };
      }

      // Fetch quizzes from Supabase for archive/list/numbering
      async function fetchSupabaseQuizzes() {
        const { data, error } = await supabaseClient
          .from('quizzes')
          .select('quiz_slug, quiz_url, title, r2_key');
        supabaseQuizzes = data || [];
        return supabaseQuizzes;
      }

      // Load quizzes from localStorage (legacy, for compatibility)
      function loadLocalQuizzes() {
        let q = localStorage.getItem('3c-quiz-admin-quizzes-v3');
        if (!q) return [];
        try {
          const arr = JSON.parse(q);
          if (!Array.isArray(arr)) return [];
          return arr;
        } catch {
          return [];
        }
      }
      function saveQuizzes() {
        localStorage.setItem('3c-quiz-admin-quizzes-v3', JSON.stringify(quizzes));
      }

      // Generate new quiz ID based on Supabase data to avoid duplicates
      async function newQuizId() {
        await fetchSupabaseQuizzes();
        const used = supabaseQuizzes.map(q => {
          let m = q.quiz_slug.match(/^quiz\.(\d+)$/);
          return m ? parseInt(m[1]) : null;
        }).filter(n => n !== null);
        let n = 1;
        while (used.includes(n)) n++;
        return `quiz.${String(n).padStart(2,'0')}`;
      }

      // Render quiz archive table from Supabase data, with Edit button, sorted by quiz number ascending
      async function renderQuizArchive() {
        await fetchSupabaseQuizzes();
        if (!supabaseQuizzes.length) return `<div style="color:var(--text-muted);padding:20px;">No quizzes found in Supabase.</div>`;

        // Sort by quiz number descending (latest created shows first)
        const sortedQuizzes = [...supabaseQuizzes].sort((a, b) => {
          const getNum = q => parseInt((q.quiz_slug.match(/\.(\d+)$/) || [])[1] || 0);
          return getNum(b) - getNum(a);
        });

        return `
          <section id="quiz-archive-section">
            <div>
              <h2>Quiz Archive</h2>
              <table style="width:100%;border-collapse:collapse;border-radius:8px;overflow:hidden;">
                <thead>
                  <tr>
                    <th style="text-align:left;">Edit</th>
                    <th style="text-align:left;">Quiz #</th>
                    <th style="text-align:left;">Title</th>
                    <th style="text-align:left;">URL</th>
                  </tr>
                </thead>
                <tbody>
                ${sortedQuizzes.map(q => `
                  <tr>
                    <td>
                      <button onclick="window.onLoadQuizFromArchiveBySlug('${q.quiz_slug}')" style="background:#7c3aed;color:#fff;font-weight:600;">Edit</button>
                    </td>
                    <td>${q.quiz_slug}</td>
                    <td>${q.title || ''}</td>
                    <td>
                      <input type="text" value="${q.quiz_url || `https://anica-blip.github.io/3c-quiz-admin/landing.html?quiz=${q.quiz_slug}`}" readonly style="width:60%;">
                      <button onclick="navigator.clipboard.writeText('${q.quiz_url || `https://anica-blip.github.io/3c-quiz-admin/landing.html?quiz=${q.quiz_slug}`}')" style="background:#a855f7;color:#fff;margin-left:6px;">Copy</button>
                      <a href="${q.quiz_url || `https://anica-blip.github.io/3c-quiz-admin/landing.html?quiz=${q.quiz_slug}`}" target="_blank">Open ↗</a>
                    </td>
                  </tr>
                `).join('')}
                </tbody>
              </table>
            </div>
          </section>
        `;
      }

      // Correct handler: open quiz by quiz_slug, not index!
      window.onLoadQuizFromArchiveBySlug = async function(slug) {
        await fetchSupabaseQuizzes();
        const quiz = supabaseQuizzes.find(q => q.quiz_slug === slug);
        if (!quiz) return;

        // Load pages from R2 via worker (pages column no longer exists in Supabase)
        let pages = [];
        try {
          const r2Res = await fetch(`https://3c-quiz.3c-innertherapy.workers.dev/quiz/${slug}`);
          if (r2Res.ok) {
            const r2Data = await r2Res.json();
            pages = r2Data.pages || [];
          }
        } catch (e) {
          console.warn("R2 load failed for", slug, e.message);
        }

        const editorQuiz = {
          id: quiz.quiz_slug,
          title: quiz.title,
          pages: pages
        };
        // Loaded fresh from the server, so it matches exactly right now —
        // snapshot it immediately, or init() would wrongly treat this as
        // unsaved work on the next open even if nothing gets changed.
        editorQuiz._savedSnapshot = JSON.stringify({ id: editorQuiz.id, title: editorQuiz.title, pages: editorQuiz.pages });
        quizzes.push(editorQuiz);
        currentQuizIdx = quizzes.length-1;
        selectedPageIdx = 0;
        selectedBlockIdx = -1;
        saveQuizzes();
        renderApp();
      };

      window.onBlockFontSize = function(bi, val) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        page.blocks[bi].size = parseInt(val)||18;
        saveQuizzes();
        renderApp();
      };
      window.onBlockColor = function(bi, val) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        page.blocks[bi].color = val;
        saveQuizzes();
        renderApp();
      };
      window.onBlockPos = function(bi, prop, val) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        page.blocks[bi][prop] = parseInt(val)||0;
        // Manually editing a description block's Y position takes it out
        // of auto-positioning permanently for this block — the drawer is
        // meant to give full freedom to move/expand/reposition, and the
        // auto-calc should only ever be a helpful starting default, never
        // something that keeps overwriting a deliberate manual choice.
        if (prop === 'y' && page.blocks[bi].type === 'desc') {
          page.blocks[bi].descYManual = true;
        }
        saveQuizzes();
        renderApp();
      };

      window.onQuizTitleChange = function(val) {
        quizzes[currentQuizIdx].title = val;
        saveQuizzes();
      };
      window.onPrevPage = function() {
        if (selectedPageIdx > 0) {
          selectedPageIdx--; selectedBlockIdx = -1; renderApp();
        }
      }
      window.onNextPage = function() {
        let quiz = quizzes[currentQuizIdx];
        if (selectedPageIdx < quiz.pages.length-1) {
          selectedPageIdx++; selectedBlockIdx = -1; renderApp();
        }
      }
      window.onSavePage = function() {
        saveQuizzes();
        alert("Page saved!");
      }

      window.onSaveQuiz = async function() {
        const statusDiv = document.getElementById("supabase-status");
        if (statusDiv) statusDiv.textContent = '⏳ Saving...';
        let qz = quizzes[currentQuizIdx];

        const quiz_slug = qz.id;
        const quiz_url = `https://anica-blip.github.io/3c-quiz-admin/landing.html?quiz=${quiz_slug}`;
        const r2_key = `Quizzes/${quiz_slug}.json`;
        const WORKER_URL = `https://3c-quiz.3c-innertherapy.workers.dev`;

        if (!supabaseClient) {
          showFatalError("Supabase client not loaded yet, please reload and try again.");
          return;
        }

        // ── Step 1: Save full quiz JSON to R2 via worker ─────────────────────
        let r2Ok = false;
        try {
          // The Worker only accepts saves from the signed-in owner, so send the login token
          const { data: sessionData } = await supabaseClient.auth.getSession();
          const accessToken = sessionData && sessionData.session && sessionData.session.access_token;
          if (!accessToken) {
            throw new Error("You are not signed in. Please log in again and retry.");
          }
          const r2Res = await fetch(`${WORKER_URL}/quiz/${quiz_slug}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${accessToken}`
            },
            body: JSON.stringify({ id: qz.id, title: qz.title, pages: qz.pages }, null, 2)
          });
          if (!r2Res.ok) {
            const errText = await r2Res.text();
            throw new Error(`R2 worker error ${r2Res.status}: ${errText}`);
          }
          r2Ok = true;
        } catch (r2Err) {
          if (statusDiv) {
            statusDiv.style.color = "#c00";
            statusDiv.textContent = "❌ R2 save failed: " + r2Err.message;
          }
          alert("R2 save failed: " + r2Err.message);
          return;
        }

        // ── Step 2: Update Supabase index row (no pages — R2 carries that) ───
        const { data: existingRow, error: selectError } = await supabaseClient
          .from('quizzes')
          .select('quiz_slug')
          .eq('quiz_slug', quiz_slug)
          .maybeSingle();

        if (selectError) {
          if (statusDiv) {
            statusDiv.style.color = "#c00";
            statusDiv.textContent = "❌ Supabase check failed: " + selectError.message;
          }
          alert("Supabase check failed: " + selectError.message);
          return;
        }

        let saveError;
        if (existingRow) {
          const { error } = await supabaseClient
            .from('quizzes')
            .update({ quiz_url, title: qz.title, r2_key })
            .eq('quiz_slug', quiz_slug);
          saveError = error;
        } else {
          const { error } = await supabaseClient
            .from('quizzes')
            .insert([{ quiz_slug, quiz_url, title: qz.title, r2_key }]);
          saveError = error;
        }

        if (saveError) {
          if (statusDiv) {
            statusDiv.style.color = "#e60";
            statusDiv.textContent = "⚠️ R2 saved ✅ but Supabase index failed: " + saveError.message;
          }
          alert("Quiz JSON saved to R2 ✅\nBut Supabase index update failed: " + saveError.message);
        } else {
          if (statusDiv) {
            statusDiv.style.color = "#22c55e";
            statusDiv.textContent = existingRow
              ? "✅ Quiz updated (R2 + Supabase)"
              : "✅ Quiz saved (R2 + Supabase)";
          }
          alert(existingRow ? "Quiz updated in R2 + Supabase!" : "Quiz saved to R2 + Supabase!");
          // Snapshot exactly what was just persisted, so a future app open
          // can tell "safely saved, no changes since" apart from "there's
          // real unsaved work here" — see init()'s filter below.
          qz._savedSnapshot = JSON.stringify({ id: qz.id, title: qz.title, pages: qz.pages });
          saveQuizzes();
          await renderApp();
        }
      };

      window.onExportQuiz = function() {
        let qz = quizzes[currentQuizIdx];
        let data = JSON.stringify(qz, null, 2);
        let blob = new Blob([data], {type: "application/json"});
        let url = URL.createObjectURL(blob);
        let a = document.createElement("a");
        a.href = url;
        a.download = `${qz.id}.json`;
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url), 500);
      };
      window.onImportQuiz = function() {
        let inp = document.createElement("input");
        inp.type = "file";
        inp.accept = ".json,application/json";
        inp.onchange = e => {
          let file = inp.files[0];
          let reader = new FileReader();
          reader.onload = function(ev) {
            try {
              let data = JSON.parse(ev.target.result);
              if (data && data.id && data.pages) {
                quizzes.push(data);
                currentQuizIdx = quizzes.length-1;
                selectedPageIdx = 0;
                selectedBlockIdx = -1;
                saveQuizzes();
                renderApp();
              } else {
                alert("Invalid quiz file.");
              }
            } catch {
              alert("Import failed.");
            }
          };
          reader.readAsText(file);
        };
        inp.click();
      };

      window.onSelectPage = function(idx) {
        selectedPageIdx = idx;
        selectedBlockIdx = -1;
        renderApp();
      };
      window.onMovePageUpSingle = function(idx) {
        if (idx <= 0) return;
        let quiz = quizzes[currentQuizIdx];
        let pages = quiz.pages;
        [pages[idx-1], pages[idx]] = [pages[idx], pages[idx-1]];
        selectedPageIdx = idx-1;
        saveQuizzes();
        renderApp();
      };
      window.onMovePageDownSingle = function(idx) {
        let quiz = quizzes[currentQuizIdx];
        let pages = quiz.pages;
        if (idx >= pages.length-1) return;
        [pages[idx+1], pages[idx]] = [pages[idx], pages[idx+1]];
        selectedPageIdx = idx+1;
        saveQuizzes();
        renderApp();
      };
      window.onRemovePage = function(idx) {
        let quiz = quizzes[currentQuizIdx];
        quiz.pages.splice(idx, 1);
        if (selectedPageIdx >= quiz.pages.length) selectedPageIdx = quiz.pages.length-1;
        selectedBlockIdx = -1;
        saveQuizzes();
        renderApp();
      };
      window.onAddPage = function() {
        let quiz = quizzes[currentQuizIdx];
        quiz.pages = quiz.pages || [];
        quiz.pages.push({ bg: "", blocks: [] });
        selectedPageIdx = quiz.pages.length-1;
        selectedBlockIdx = -1;
        saveQuizzes();
        renderApp();
      };
      window.onDuplicatePage = function() {
        let quiz = quizzes[currentQuizIdx];
        let page = quiz.pages[selectedPageIdx];
        if (!page) return;
        let copy = JSON.parse(JSON.stringify(page));
        quiz.pages.splice(selectedPageIdx+1, 0, copy);
        selectedPageIdx = selectedPageIdx+1;
        selectedBlockIdx = -1;
        saveQuizzes();
        renderApp();
      };
      window.onNewQuizTab = async function() {
        // Generate a new quiz ID based on Supabase to avoid collision
        const id = await newQuizId();
        const newQuiz = Object.assign(blankQuiz(), {id});
        quizzes.push(newQuiz);
        currentQuizIdx = quizzes.length-1;
        selectedPageIdx = 0;
        selectedBlockIdx = -1;
        saveQuizzes();
        renderApp();
      };
      window.onBgChange = function(val) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        page.bg = val;
        saveQuizzes();
        renderApp();
      };
      window.onPickBg = function() {
        let val = prompt(`Enter background image filename (in static/):\nCurrent: ${quizzes[currentQuizIdx].pages[selectedPageIdx].bg}`);
        if (val) {
          quizzes[currentQuizIdx].pages[selectedPageIdx].bg = val.startsWith('static/') ? val : "static/" + val.replace(/^static\//,'');
          saveQuizzes();
          renderApp();
        }
      };

      // ── Close drawer — stays closed until user manually reopens ────────────
      window.onCloseDrawer = function() {
        drawerOpen = false;
        drawerDismissed = true;
        renderApp();
      };

      // ── Manually reopen drawer ──────────────────────────────────────────────
      window.onOpenDrawer = function() {
        drawerOpen = true;
        drawerDismissed = false;
        renderApp();
      };

      // Mirrors quiz_app_1_.js calculateTextHeight() exactly, so the admin
      // canvas measures rendered title height the same way the live quiz does.
      function calculateTextHeight(text, fontSize, fontFamily, width, lineHeight = 1.2) {
        const tempDiv = document.createElement('div');
        tempDiv.style.position = 'absolute';
        tempDiv.style.visibility = 'hidden';
        tempDiv.style.whiteSpace = 'pre-line';
        tempDiv.style.wordBreak = 'break-word';
        tempDiv.style.overflowWrap = 'break-word';
        tempDiv.style.width = width + 'px';
        tempDiv.style.fontSize = fontSize + 'px';
        tempDiv.style.fontFamily = fontFamily || "'Montserrat', Arial, sans-serif";
        tempDiv.style.lineHeight = lineHeight;
        tempDiv.innerHTML = text || '';
        document.body.appendChild(tempDiv);
        const height = tempDiv.offsetHeight;
        document.body.removeChild(tempDiv);
        return height;
      }

      function renderCanvas(page) {
        if (!page) return `<div class="editor-canvas"></div>`;

        // Mirror quiz_app_1_.js: on static/2.png and static/5a-5d.png the
        // description's Y defaults to sitting directly below the title's
        // actual rendered text height + 8px gap — but only as a starting
        // point. The moment Chef edits Y herself via the drawer (see
        // onBlockPos's descYManual flag), this stops touching it — full
        // manual freedom to move/expand takes priority over the default.
        const bg = page.bg || '';
        const needsDynamicDesc = bg === "static/2.png" || /^static\/5[a-d]\.png$/.test(bg);
        if (needsDynamicDesc) {
          const titleBlock = (page.blocks||[]).find(b => b.type === "title");
          const descBlock = (page.blocks||[]).find(b => b.type === "desc");
          if (titleBlock && descBlock && titleBlock.text && !descBlock.descYManual) {
            const titleHeight = calculateTextHeight(titleBlock.text, titleBlock.size, "'Montserrat', Arial, sans-serif", titleBlock.w);
            descBlock.y = Math.round(titleBlock.y + titleHeight + 8);
          }
        }

        return `
          <div class="editor-canvas" id="editor-canvas" style="width:${CANVAS_W}px;height:${CANVAS_H}px;position:relative;">
            <img class="bg" src="${page.bg||''}" alt="bg">
            ${(page.blocks||[]).map((b,bi) => `
              <div class="text-block${bi===selectedBlockIdx?' selected':''}"
                style="
                  left:${b.x}px;top:${b.y}px;
                  width:${b.w}px;
                  height:${b.h}px;
                  font-size:${b.size}px;
                  color:${b.color};
                  font-weight: ${b.bold ? 'bold' : 'normal'};
                  text-align:${b.align||'left'};
                  position:absolute;
                  "
                data-idx="${bi}"
                tabindex="0"
                onclick="onSelectBlock(${bi});"
                >
                <span class="block-label">${b.label||b.type}</span>
                <div class="block-content" contenteditable="true"
                  oninput="onBlockTextInput(${bi},this)"
                  spellcheck="true"
                  style="
                    direction: ltr !important; 
                    text-align: inherit;
                    font-size:inherit;
                    color:inherit;
                    font-weight: inherit;
                    width:100%;
                    min-height:24px;
                    outline:none;
                    background:transparent;
                    border:none;
                    overflow-wrap:break-word;
                    white-space:pre-wrap;
                    resize:none;
                    display:block;
                    vertical-align:top;
                    padding:4px;
                    margin:0;
                    max-height:none;
                    overflow-y:auto;"
                  >${b.text ? b.text.replace(/</g,"&lt;").replace(/\n/g,"<br>") : ""}</div>
                <div class="resize-handle" data-idx="${bi}" title="Resize"></div>
              </div>
            `).join('')}
          </div>
        `;
      }

      // ── Block settings rendered inside the slide-out drawer ────────────────
      function renderBlockSettingsDrawer(page) {
        let b = (page.blocks||[])[selectedBlockIdx];
        if (!b) return `<div class="drawer-empty">Click any block on the canvas<br>to edit its settings here.</div>`;
        return `
          <div class="sf-info-card">
            <code>${b.label||b.type}</code><br>
            W: <code>${b.w}</code> &times; H: <code>${b.h}</code><br>
            X: <code>${b.x}</code> &times; Y: <code>${b.y}</code>
          </div>

          <div class="sf-group">
            <label class="sf-label">Font Size (px)</label>
            <input class="sf-input" type="number" min="10" max="64" value="${b.size}"
              onchange="onBlockFontSize(${selectedBlockIdx},this.value)">
          </div>

          <div class="sf-group">
            <label class="sf-label">Text Color</label>
            <input class="sf-color" type="color" value="${b.color}"
              onchange="onBlockColor(${selectedBlockIdx},this.value)">
          </div>

          <div class="sf-row">
            <input class="sf-checkbox" type="checkbox" id="sf-bold-check" ${b.bold ? 'checked' : ''}
              onchange="onBlockBold(${selectedBlockIdx},this.checked)">
            <label class="sf-check-label" for="sf-bold-check">Bold text</label>
          </div>

          <div class="sf-group">
            <label class="sf-label">Text Align</label>
            <select class="sf-select" onchange="onBlockAlign(${selectedBlockIdx},this.value)">
              <option value="left" ${b.align==="left"?"selected":""}>Left</option>
              <option value="center" ${b.align==="center"?"selected":""}>Center</option>
            </select>
          </div>

          <div class="sf-grid2">
            <div class="sf-group">
              <label class="sf-label">Width (px)</label>
              <input class="sf-input" type="number" min="80" max="${CANVAS_W-16}" value="${b.w}"
                onchange="onBlockPos(${selectedBlockIdx},'w',this.value)">
            </div>
            <div class="sf-group">
              <label class="sf-label">Height (px)</label>
              <input class="sf-input" type="number" min="24" max="${CANVAS_H}" value="${b.h}"
                onchange="onBlockPos(${selectedBlockIdx},'h',this.value)">
            </div>
            <div class="sf-group">
              <label class="sf-label">X Position</label>
              <input class="sf-input" type="number" min="0" max="${CANVAS_W-20}" value="${b.x}"
                onchange="onBlockPos(${selectedBlockIdx},'x',this.value)">
            </div>
            <div class="sf-group">
              <label class="sf-label">Y Position</label>
              <input class="sf-input" type="number" min="0" max="${CANVAS_H-20}" value="${b.y}"
                onchange="onBlockPos(${selectedBlockIdx},'y',this.value)">
            </div>
          </div>
        `;
      }

      // ── Legacy renderBlockSettings kept for internal reference (not used in UI) ──
      function renderBlockSettings(page) {
        let b = (page.blocks||[])[selectedBlockIdx];
        if (!b) return `<div style="margin-top:20px;">Select a block to edit its settings here.</div>`;
        return `
          <div style="margin-bottom:8px;">
            <button onclick="onSelectBlock(${selectedBlockIdx})" style="font-weight:bold;">${b.label||b.type}</button>
          </div>
          <div class="block-settings">
            <div style="font-size:1em;">
              <b>W</b>: ${b.w} &times; <b>H</b>: ${b.h}<br>
              <b>X</b>: ${b.x} &times; <b>Y</b>: ${b.y}
            </div>
            <label>Font Size: 
              <input type="number" min="10" max="64" value="${b.size}" style="width:48px;"
                onchange="onBlockFontSize(${selectedBlockIdx},this.value)">
            </label>
            <label>Color: 
              <input type="color" value="${b.color}"
                onchange="onBlockColor(${selectedBlockIdx},this.value)">
            </label>
            <label>Bold: 
              <input type="checkbox" ${b.bold ? 'checked' : ''}
                onchange="onBlockBold(${selectedBlockIdx},this.checked)">
            </label>
            <label>Width: 
              <input type="number" min="80" max="${CANVAS_W-16}" value="${b.w}" style="width:48px;"
                onchange="onBlockPos(${selectedBlockIdx},'w',this.value)">
            </label>
            <label>Height: 
              <input type="number" min="24" max="${CANVAS_H}" value="${b.h}" style="width:48px;"
                onchange="onBlockPos(${selectedBlockIdx},'h',this.value)">
            </label>
            <label>X: 
              <input type="number" min="0" max="${CANVAS_W-20}" value="${b.x}" style="width:48px;"
                onchange="onBlockPos(${selectedBlockIdx},'x',this.value)">
            </label>
            <label>Y: 
              <input type="number" min="0" max="${CANVAS_H-20}" value="${b.y}" style="width:48px;"
                onchange="onBlockPos(${selectedBlockIdx},'y',this.value)">
            </label>
            <label>Align:
              <select onchange="onBlockAlign(${selectedBlockIdx},this.value)">
                <option value="left" ${b.align==="left"?"selected":""}>Left</option>
                <option value="center" ${b.align==="center"?"selected":""}>Center</option>
              </select>
            </label>
          </div>
        `;
      }

      function attachCanvasEvents() {
        const canvas = document.getElementById('editor-canvas');
        if (!canvas) return;
        const page = quizzes[currentQuizIdx].pages[selectedPageIdx];

        canvas.querySelectorAll('.text-block').forEach((blockEl, bi) => {
          // Drag: start on the block wrapper — but NOT on the contenteditable or resize handle
          blockEl.onmousedown = e => {
            if (e.target.classList.contains('block-content') ||
                e.target.classList.contains('resize-handle')) return;
            dragIdx     = bi;
            dragResizing = false;
            dragStartX  = e.clientX;
            dragStartY  = e.clientY;
            dragStartBlock = { ...page.blocks[bi] };
            document.body.style.userSelect = "none";
            e.preventDefault();
          };

          // Resize: start on the resize handle
          const resizeHandle = blockEl.querySelector('.resize-handle');
          if (resizeHandle) {
            resizeHandle.onmousedown = e => {
              dragIdx      = bi;
              dragResizing = true;
              dragStartX   = e.clientX;
              dragStartY   = e.clientY;
              dragStartBlock = { ...page.blocks[bi] };
              document.body.style.userSelect = "none";
              e.stopPropagation();
              e.preventDefault();
            };
          }
        });

        // Mousemove: update data model + DOM directly — NO renderApp() call.
        // renderApp() destroys the canvas on every call, which kills drag state.
        window.onmousemove = e => {
          if (dragIdx === -1) return;
          const block = page.blocks[dragIdx];
          if (!block) return;

          // Re-query the element each move (safe after any re-render)
          const currentCanvas = document.getElementById('editor-canvas');
          const domBlock = currentCanvas
            ? currentCanvas.querySelectorAll('.text-block')[dragIdx]
            : null;

          if (dragResizing) {
            const dw = e.clientX - dragStartX;
            const dh = e.clientY - dragStartY;
            block.w = Math.max(80, Math.min(CANVAS_W - 16, dragStartBlock.w + dw));
            block.h = Math.max(24, dragStartBlock.h + dh);
            if (domBlock) {
              domBlock.style.width  = block.w + 'px';
              domBlock.style.height = block.h + 'px';
            }
          } else {
            const dx = e.clientX - dragStartX;
            const dy = e.clientY - dragStartY;
            block.x = Math.max(0, Math.min(CANVAS_W - block.w, dragStartBlock.x + dx));
            block.y = Math.max(0, Math.min(CANVAS_H - block.h, dragStartBlock.y + dy));
            if (domBlock) {
              domBlock.style.left = block.x + 'px';
              domBlock.style.top  = block.y + 'px';
            }
          }
        };

        // Mouseup: drag ends — save data, update drawer coords only (no full re-render)
        window.onmouseup = () => {
          if (dragIdx === -1) return;
          dragIdx      = -1;
          dragResizing = false;
          document.body.style.userSelect = "";
          saveQuizzes();
          // Refresh drawer position/size readout without destroying the canvas
          if (drawerOpen && selectedBlockIdx >= 0) {
            const pg = quizzes[currentQuizIdx].pages[selectedPageIdx];
            const drawerBody = document.querySelector('.drawer-body');
            if (drawerBody) drawerBody.innerHTML = renderBlockSettingsDrawer(pg);
          }
        };
      }

      // ── Main render function ────────────────────────────────────────────────
      async function renderApp() {
        try {
          const app = document.getElementById('app');
          if (!app) throw new Error("App container not found!");
          const quiz = quizzes[currentQuizIdx] || blankQuiz();
          const pages = quiz.pages || [];
          const page = pages[selectedPageIdx] || {};
          const activeBlock = (page.blocks||[])[selectedBlockIdx];

          // renderApp() fully replaces app.innerHTML on every call — that
          // destroys and recreates .sidebar-left, which silently resets
          // its scroll position to the top. Save it here, restore it after
          // the new DOM is in place, so selecting a page you'd scrolled
          // down to find doesn't jump you back to the top of the list.
          const prevSidebarScroll = document.querySelector('.sidebar-left')?.scrollTop || 0;

          app.innerHTML = `
            <div class="editor-viewport">
            <!-- ── TOPBAR ── -->
            <div class="topbar">
              <span class="app-title">3c-<strong>quiz</strong>-admin</span>
              <span class="topbar-credit">Built by Claude × Chef Anica · 3C Thread To Success</span>
              <div class="topbar-actions">
                <button class="tbtn" onclick="onSaveQuiz()">💾 Save Quiz</button>
                <button class="tbtn tbtn-orange" onclick="onExportQuiz()">⬇ Export JSON</button>
                <button class="tbtn tbtn-outline" onclick="onImportQuiz()">⬆ Import JSON</button>
              </div>
            </div>

            <!-- ── SUBBAR ── -->
            <div class="subbar">
              <button class="sbtn" onclick="onNewQuizTab()">+ New Quiz</button>
              <div class="subbar-sep"></div>
              <span class="subbar-label">Quiz ID:</span>
              <span class="quiz-id-badge">${quiz.id}</span>
              <input type="text" value="${quiz.title}" style="width:155px;" onchange="onQuizTitleChange(this.value)" placeholder="New Quiz">
              <div class="subbar-sep"></div>
              <div class="page-nav-wrap">
                <button class="sbtn" onclick="onPrevPage()" ${selectedPageIdx===0?'disabled':''}>←</button>
                <span class="page-nav-text">Page ${selectedPageIdx+1} / ${pages.length}</span>
                <button class="sbtn" onclick="onNextPage()" ${selectedPageIdx===pages.length-1?'disabled':''}>→</button>
              </div>
              <button class="sbtn" onclick="onSavePage()">💾 Save Page</button>
              <div class="subbar-sep"></div>
              <span class="subbar-label">BG:</span>
              <input type="text" value="${page.bg||''}" style="width:126px;" onchange="onBgChange(this.value)" placeholder="static/1.png">
              <button class="sbtn" onclick="onPickBg()">Pick Image</button>
            </div>

            <!-- ── EDITOR LAYOUT (3-column) ── -->
            <div class="editor-layout">

              <!-- LEFT: Pages sidebar -->
              <div class="sidebar-left">
                <div class="page-list">
                  <div class="sidebar-section-title">Pages</div>
                  <ul>
                    ${pages.map((p, i) => `
                      <li>
                        <button class="page-button ${i===selectedPageIdx?'active':''}" onclick="onSelectPage(${i})">
                          <img class="page-img-thumb" src="${p.bg || ''}" alt="" onerror="this.style.display='none';">
                          <span class="img-filename">${(p.bg||'').replace('static/','') || `Page ${i+1}`}</span>
                        </button>
                        <button class="page-ctrl-btn" onclick="onMovePageUpSingle(${i})" ${i===0?'disabled':''} title="Move Up">↑</button>
                        <button class="page-ctrl-btn" onclick="onMovePageDownSingle(${i})" ${i===pages.length-1?'disabled':''} title="Move Down">↓</button>
                        <button class="page-ctrl-btn danger" onclick="onRemovePage(${i})" title="Remove">✕</button>
                      </li>
                    `).join('')}
                  </ul>
                  <div class="page-actions-row">
                    <button class="pabtn" onclick="onAddPage()">+ Add Page</button>
                    <button class="pabtn" onclick="onDuplicatePage()">Duplicate</button>
                  </div>
                </div>
              </div>

              <!-- CENTER: Canvas -->
              <div class="canvas-area">
                ${renderCanvas(page)}
              </div>

              <!-- RIGHT: Add Block panel -->
              <div class="block-add-panel">
                <div class="sidebar-section-title">Add Block</div>
                <button class="add-block-btn" onclick="onAddBlock('title')">Title</button>
                <button class="add-block-btn" onclick="onAddBlock('desc')">Description</button>
                <button class="add-block-btn" onclick="onAddBlock('question')">Question</button>
                <button class="add-block-btn" onclick="onAddAnswerBlock('A')">Answer A</button>
                <button class="add-block-btn" onclick="onAddAnswerBlock('B')">Answer B</button>
                <button class="add-block-btn" onclick="onAddAnswerBlock('C')">Answer C</button>
                <button class="add-block-btn" onclick="onAddAnswerBlock('D')">Answer D</button>
                <div class="add-block-divider"></div>
                <button class="add-block-danger" onclick="onRemoveAllBlocks()">Remove All</button>
                <button class="add-block-danger" onclick="onRemoveBlockSidebar()" ${selectedBlockIdx<0?"disabled":""}>Remove Block</button>
                <div class="add-block-divider"></div>
                <button class="settings-open-btn"
                  onclick="onOpenDrawer()"
                  ${selectedBlockIdx < 0 ? 'disabled' : ''}
                  title="${selectedBlockIdx < 0 ? 'Select a block first' : 'Open block settings panel'}">
                  ⚙ Block Settings
                </button>
              </div>

            </div>
            </div>

            <!-- ── SETTINGS DRAWER (slide-out, fixed position) ── -->
            <div class="settings-drawer ${drawerOpen && selectedBlockIdx >= 0 ? 'open' : ''}">
              <div class="drawer-header">
                <span class="drawer-title">
                  ⚙ Block Settings
                  ${activeBlock ? `<span class="drawer-block-name">— ${activeBlock.label || activeBlock.type}</span>` : ''}
                </span>
                <button class="drawer-close" onclick="onCloseDrawer()" title="Close — won't reopen automatically">✕</button>
              </div>
              <div class="drawer-body">
                ${renderBlockSettingsDrawer(page)}
              </div>
            </div>

            <!-- ── STATUS BAR ── -->
            <div id="supabase-status"></div>

            <!-- ── QUIZ ARCHIVE (below editor) ── -->
            <div id="quiz-archive-wrap" style="width:100%;"></div>
          `;

          setTimeout(attachCanvasEvents, 30);

          // Restore sidebar scroll position now that the new list exists
          const sidebarEl = document.querySelector('.sidebar-left');
          if (sidebarEl) sidebarEl.scrollTop = prevSidebarScroll;
          setTimeout(()=>{
            if (selectedBlockIdx >= 0) {
              let canvas = document.getElementById("editor-canvas");
              if (canvas) {
                let blockEls = canvas.querySelectorAll('.text-block');
                let contentEl = blockEls[selectedBlockIdx]?.querySelector('.block-content');
                if (contentEl) {
                  contentEl.focus();
                  // FORCE cursor to end and ensure LTR
                  const range = document.createRange();
                  const sel = window.getSelection();
                  range.selectNodeContents(contentEl);
                  range.collapse(false);
                  sel.removeAllRanges();
                  sel.addRange(range);
                  contentEl.style.direction = 'ltr';
                  contentEl.style.textAlign = 'left';
                }
              }
            }
          }, 100);

          // Render quiz archive BELOW the editor/app
          const archiveDiv = document.getElementById('quiz-archive-wrap');
          if (archiveDiv) archiveDiv.innerHTML = await renderQuizArchive();
        } catch(e) {
          showFatalError("Render error: " + e.message);
        }
      }

      // ========== Block/Page/Quiz Control Logic ==========

      window.onAddAnswerBlock = function(letter) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        let coords = getCoordinatesForBackground(page.bg, `answer${letter}`);
        
        if (!coords) {
          coords = {
            "A": { x: 31, y: 180 },
            "B": { x: 31, y: 248 },
            "C": { x: 31, y: 318 },
            "D": { x: 31, y: 387 }
          }[letter];
          coords.w = 294;
          coords.h = 60;
        }
        
        page.blocks = page.blocks || [];
        page.blocks.push({
          type: "answer",
          label: `Answer ${letter}`,
          resultType: letter,
          text: "",
          x: coords.x, y: coords.y,
          w: coords.w, h: coords.h,
          size: 16,
          color: "#ffffff",
          align: "left",
          bold: true,
          maxlen: 200
        });
        selectedBlockIdx = page.blocks.length-1;
        saveQuizzes();
        renderApp();
      };

      window.onRemoveBlockSidebar = function() {
        if (selectedBlockIdx < 0) return;
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        page.blocks.splice(selectedBlockIdx,1);
        selectedBlockIdx = -1;
        saveQuizzes();
        renderApp();
      };

      window.onAddBlock = function(type) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        let coords = getCoordinatesForBackground(page.bg, type);
        let tpl = BLOCK_TYPES.find(b => b.type===type);
        
        if (!tpl && !coords) return;
        
        // Use coordinates from background or template
        let blockData = {
          type: type,
          label: tpl ? tpl.label : type.charAt(0).toUpperCase() + type.slice(1),
          text: "",
          size: tpl ? tpl.size : 18,
          color: "#ffffff",
          align: "left",
          bold: true,
          maxlen: tpl ? tpl.maxlen : 500
        };
        
        if (coords) {
          Object.assign(blockData, coords);
        } else {
          Object.assign(blockData, {
            x: tpl.x, y: tpl.y, w: tpl.w, h: tpl.h
          });
        }
        
        page.blocks = page.blocks || [];
        page.blocks.push(blockData);
        selectedBlockIdx = page.blocks.length-1;
        saveQuizzes();
        renderApp();
      };

      window.onRemoveAllBlocks = function() {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        page.blocks = [];
        selectedBlockIdx = -1;
        saveQuizzes();
        renderApp();
      };

      window.onSelectBlock = function(idx) {
        // If this block is already selected, do NOT re-render.
        // Re-rendering destroys the contenteditable and kills typing.
        if (selectedBlockIdx === idx) return;
        selectedBlockIdx = idx;
        // Only auto-open drawer if user hasn't explicitly closed it
        if (!drawerDismissed) {
          drawerOpen = true;
        }
        renderApp();
      };

      window.onBlockAlign = function(idx, val) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        let b = page.blocks[idx];
        b.align = val;
        saveQuizzes();
        renderApp();
      };

      window.onBlockBold = function(idx, val) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        let b = page.blocks[idx];
        b.bold = val;
        saveQuizzes();
        renderApp();
      };

      // FIXED: Debounced text input to prevent lag
      window.onBlockTextInput = function(bi, el) {
        let page = quizzes[currentQuizIdx].pages[selectedPageIdx];
        let b = page.blocks[bi];
        let text = el.innerText.replace(/\u200B/g, '');
        if (b.maxlen) text = text.slice(0, b.maxlen);
        b.text = text;
        
        // Enforce LTR direction only — do NOT override text-align
        // (block's alignment is controlled by its own settings)
        el.style.direction = 'ltr';

        // Live-sync: if this is the title block on static/2.png or
        // static/5a-5d.png, reposition the description's Y immediately
        // as the title grows/shrinks — mirrors quiz_app_1_.js exactly.
        // Width/height of the description are untouched, so resizing
        // stays fully independent.
        const bg = page.bg || '';
        const needsDynamicDesc = bg === "static/2.png" || /^static\/5[a-d]\.png$/.test(bg);
        if (needsDynamicDesc && b.type === "title") {
          const descIdx = page.blocks.findIndex(bl => bl.type === "desc");
          if (descIdx !== -1 && !page.blocks[descIdx].descYManual) {
            const descBlock = page.blocks[descIdx];
            const titleHeight = calculateTextHeight(text, b.size, "'Montserrat', Arial, sans-serif", b.w);
            descBlock.y = Math.round(b.y + titleHeight + 8);

            const canvas = document.getElementById('editor-canvas');
            const descEl = canvas ? canvas.querySelectorAll('.text-block')[descIdx] : null;
            if (descEl) descEl.style.top = descBlock.y + 'px';

            if (selectedBlockIdx === descIdx) {
              const drawerBody = document.querySelector('.drawer-body');
              if (drawerBody) drawerBody.innerHTML = renderBlockSettingsDrawer(page);
            }
          }
        }
        
        // Clear previous timeout
        if (textInputTimeout) {
          clearTimeout(textInputTimeout);
        }
        
        // Save with debounce - only save after user stops typing for 300ms
        textInputTimeout = setTimeout(() => {
          saveQuizzes();
          // Only update drawer settings if visible
          updateBlockSettingsOnly(bi);
        }, 300);
      };
      
      // Helper: update just the drawer settings content without full re-render
      function updateBlockSettingsOnly(blockIndex) {
        if (selectedBlockIdx === blockIndex) {
          const page = quizzes[currentQuizIdx].pages[selectedPageIdx];
          const drawerBody = document.querySelector('.drawer-body');
          if (drawerBody) {
            drawerBody.innerHTML = renderBlockSettingsDrawer(page);
          }
        }
      }

      // Initialization
      // Resume only quizzes with real unsaved work; quizzes that exactly
      // match their last successful R2+Supabase save are left out here —
      // they're already safely backed up, so auto-resuming them would just
      // risk an accidental reupload of unchanged content. Editing one of
      // those again is exclusively via the archive's Edit button, and the
      // moment it's actually edited it no longer matches its snapshot, so
      // it would resume normally on the next open if left unsaved again.
      (async function init() {
        quizzes = loadLocalQuizzes().filter(q => {
          const current = JSON.stringify({ id: q.id, title: q.title, pages: q.pages });
          return current !== q._savedSnapshot;
        });
        if (quizzes.length === 0) {
          const id = await newQuizId();
          quizzes.push(Object.assign(blankQuiz(), {id}));
        }
        currentQuizIdx = quizzes.length - 1;
        await renderApp();
      })();

      // ========== Finalization and Utilities ==========

      window.onerror = function(message, source, lineno, colno, error) {
        showFatalError(`Global error: ${message} at ${source}:${lineno}:${colno}`);
      };

      function deepCopy(obj) {
        return JSON.parse(JSON.stringify(obj));
      }

      window.clearApp = function() {
        quizzes = [];
        currentQuizIdx = 0;
        selectedPageIdx = 0;
        selectedBlockIdx = -1;
        localStorage.removeItem('3c-quiz-admin-quizzes-v3');
        renderApp();
      };

      window.onbeforeunload = function() {
        saveQuizzes();
      };

      window._3cQuizAdmin = {
        quizzes,
        supabaseQuizzes,
        currentQuizIdx,
        selectedPageIdx,
        selectedBlockIdx
      };

      window.reloadQuizAdmin = function() {
        window.location.reload();
      };

      window.QuizAdminAPI = {
        getQuizzes: () => quizzes,
        getCurrentQuiz: () => quizzes[currentQuizIdx],
        getQuizArchive: () => supabaseQuizzes,
        reload: () => renderApp()
      };

      window.showCredits = function() {
        alert("3c-quiz-admin by Anica-blip\nBuilt by Claude (Anthropic) × Chef Anica\n3C Thread To Success");
      };

      window.debugQuizAdmin = function() {
        console.log("Current quizzes:", quizzes);
        console.log("Supabase quizzes:", supabaseQuizzes);
        console.log("Selected page:", selectedPageIdx);
        console.log("Selected block:", selectedBlockIdx);
      };

      window.addEventListener('unhandledrejection', function(event) {
        showFatalError('Unhandled promise rejection: ' + (event.reason?.message || event.reason));
      });

      window.QuizAdminVersion = "v3.2.0";

      console.log("3c-quiz-admin v3.2.0 loaded — Dark Purple Edition.");
      console.log("Built by Claude (Anthropic) × Chef Anica · 3C Thread To Success");

    } catch(e) {
      showFatalError(e.message || e);
    }
  });

})();
