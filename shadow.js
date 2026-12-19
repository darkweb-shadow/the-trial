    function openSearch(query) {
      const value = query.trim();
      if (!value) return;
      const url = "https://duckduckgo.com/?q=" + encodeURIComponent(value);
      window.open(url, "_blank", "noopener,noreferrer");
    }

    function openAddress(value) {
      const input = value.trim();
      if (!input) return;
      if (/^https?:\/\//i.test(input)) {
        try {
          const url = new URL(input);
          if (url.protocol === "https:" || url.protocol === "http:") {
            window.open(url.href, "_blank", "noopener,noreferrer");
          }
        } catch {
          openSearch(input);
        }
        return;
      }
      if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(input) && !/\s/.test(input)) {
        window.open("https://" + input, "_blank", "noopener,noreferrer");
        return;
      }
      openSearch(input);
    }

    document.getElementById("search-form").addEventListener("submit", event => {
      event.preventDefault();
      openSearch(document.getElementById("search-input").value);
    });
    document.getElementById("address-form").addEventListener("submit", event => {
      event.preventDefault();
      openAddress(document.getElementById("address-input").value);
    });

    function showView(name) {
      document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === "view-" + name));
      document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.view === name));
    }
    document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
    document.getElementById("today").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(new Date());

    const STORAGE_KEY = "shadow_workspace_v1";
    const storageStatus = document.getElementById("storage-status");
    function setStorageStatus(message, error) {
      storageStatus.textContent = message;
      storageStatus.classList.toggle("storage-error", Boolean(error));
      storageStatus.title = error ? `${error.name}: ${error.message}` : "";
      if (error) console.error("Shadow local storage error:", error);
    }
    function loadWorkspace() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw === null) {
          setStorageStatus("Autosave on this device");
          return { version: 1 };
        }
        const value = JSON.parse(raw);
        if (!value || Array.isArray(value) || typeof value !== "object" || value.version !== 1) {
          throw new TypeError("Saved workspace has an unsupported format.");
        }
        setStorageStatus("Saved workspace loaded");
        return value;
      } catch (error) {
        setStorageStatus("Could not load saved data", error);
        return { version: 1 };
      }
    }
    const workspace = loadWorkspace();
    let pendingSave = null;
    function saveWorkspace() {
      if (pendingSave !== null) {
        clearTimeout(pendingSave);
        pendingSave = null;
      }
      try {
        workspace.version = 1;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
        setStorageStatus("Saved on this device");
        return true;
      } catch (error) {
        setStorageStatus(error.name === "QuotaExceededError" ? "Storage full — download a backup" : "Could not save locally", error);
        return false;
      }
    }
    function scheduleWorkspaceSave(onSaved) {
      if (pendingSave !== null) clearTimeout(pendingSave);
      setStorageStatus("Saving on this device");
      pendingSave = setTimeout(() => {
        pendingSave = null;
        const saved = saveWorkspace();
        if (onSaved) onSaved(saved);
      }, 300);
    }
    window.addEventListener("pagehide", () => {
      if (pendingSave !== null) saveWorkspace();
    });
    function readRecord(key) {
      const value = workspace[key];
      if (value === undefined) return {};
      if (value && typeof value === "object" && !Array.isArray(value)) return value;
      setStorageStatus(`Saved ${key} data is invalid`, new TypeError("Expected an object."));
      return {};
    }
    function readList(key) {
      const value = workspace[key];
      if (value === undefined) return [];
      if (Array.isArray(value)) return value;
      setStorageStatus(`Saved ${key} data is invalid`, new TypeError("Expected a list."));
      return [];
    }

    const docTitle = document.getElementById("doc-title");
    const docEditor = document.getElementById("doc-editor");
    const docState = document.getElementById("doc-state");
    const savedDoc = readRecord("doc");
    docTitle.value = typeof savedDoc.title === "string" ? savedDoc.title : "";
    docEditor.value = typeof savedDoc.text === "string" ? savedDoc.text : "";
    function saveDoc(immediate = false) {
      workspace.doc = { title: docTitle.value, text: docEditor.value };
      const updateState = saved => {
        docState.textContent = saved ? "Saved on this device" : "Could not save";
        docState.classList.toggle("error", !saved);
      };
      if (immediate) {
        updateState(saveWorkspace());
      } else {
        docState.textContent = "Saving…";
        scheduleWorkspaceSave(updateState);
      }
    }
    [docTitle, docEditor].forEach(field => field.addEventListener("input", saveDoc));
    function safeDocumentName() {
      return (docTitle.value.trim() || "shadow-document").replace(/[\\/:*?"<>|]/g, "-").slice(0, 80);
    }
    function insertMarkdown(before, after = "") {
      const start = docEditor.selectionStart;
      const end = docEditor.selectionEnd;
      const selected = docEditor.value.slice(start, end);
      const replacement = `${before}${selected || (after ? "text" : "")}${after}`;
      docEditor.setRangeText(replacement, start, end, "select");
      if (!selected && after) docEditor.setSelectionRange(start + before.length, start + before.length);
      docEditor.focus();
      docEditor.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function prefixMarkdownLine(prefix) {
      const start = docEditor.selectionStart;
      const lineStart = docEditor.value.lastIndexOf("\n", start - 1) + 1;
      docEditor.setRangeText(prefix, lineStart, lineStart, "start");
      docEditor.setSelectionRange(start + prefix.length, start + prefix.length);
      docEditor.focus();
      docEditor.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function appendInlineMarkdown(element, text) {
      const pattern = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
      let offset = 0;
      for (const match of text.matchAll(pattern)) {
        const index = match.index;
        if (index > offset) element.append(document.createTextNode(text.slice(offset, index)));
        const isBold = match[0].startsWith("**");
        const formatted = document.createElement(isBold ? "strong" : "em");
        formatted.textContent = match[0].slice(isBold ? 2 : 1, isBold ? -2 : -1);
        element.append(formatted);
        offset = index + match[0].length;
      }
      if (offset < text.length) element.append(document.createTextNode(text.slice(offset)));
    }
    function renderMarkdownPreview(markdown) {
      const preview = document.getElementById("doc-preview");
      preview.replaceChildren();
      let list = null;
      markdown.split(/\r?\n/).forEach(line => {
        const heading = line.match(/^(#{1,3})\s+(.+)$/);
        const bullet = line.match(/^\s*[-*]\s+(.+)$/);
        if (bullet) {
          if (!list) {
            list = document.createElement("ul");
            preview.append(list);
          }
          const item = document.createElement("li");
          appendInlineMarkdown(item, bullet[1]);
          list.append(item);
          return;
        }
        list = null;
        if (!line.trim()) return;
        const block = heading
          ? document.createElement(`h${heading[1].length}`)
          : document.createElement("p");
        appendInlineMarkdown(block, heading ? heading[2] : line);
        preview.append(block);
      });
    }
    document.getElementById("doc-bold").addEventListener("click", () => insertMarkdown("**", "**"));
    document.getElementById("doc-italic").addEventListener("click", () => insertMarkdown("*", "*"));
    document.getElementById("doc-heading").addEventListener("click", () => prefixMarkdownLine("## "));
    document.getElementById("doc-list").addEventListener("click", () => prefixMarkdownLine("- "));
    const previewToggle = document.getElementById("doc-preview-toggle");
    previewToggle.addEventListener("click", () => {
      const preview = document.getElementById("doc-preview");
      const showPreview = !docEditor.hidden;
      if (showPreview) renderMarkdownPreview(docEditor.value);
      docEditor.hidden = showPreview;
      preview.hidden = !showPreview;
      previewToggle.textContent = showPreview ? "Edit" : "Preview";
    });
    document.getElementById("download-doc").addEventListener("click", () => {
      const blob = new Blob([docEditor.value], { type: "text/plain;charset=utf-8" });
      saveDoc(true);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = safeDocumentName() + ".txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
    document.getElementById("download-markdown").addEventListener("click", () => {
      saveDoc(true);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([docEditor.value], { type: "text/markdown;charset=utf-8" }));
      link.download = safeDocumentName() + ".md";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
    document.getElementById("clear-doc").addEventListener("click", () => {
      if (!confirm("Clear the saved document from this browser?")) return;
      docTitle.value = "";
      docEditor.value = "";
      saveDoc(true);
    });

    const columns = "ABCDEFGH".split("");
    const savedSheet = readRecord("sheet");
    const cells = Object.assign(Object.create(null), savedSheet);
    const table = document.getElementById("sheet");
    const sheetState = document.getElementById("sheet-state");
    function evaluateCell(key, visiting = new Set(), cache = new Map()) {
      if (cache.has(key)) return cache.get(key);
      const raw = cells[key] || "";
      if (!raw.startsWith("=")) {
        cache.set(key, raw);
        return raw;
      }
      if (visiting.has(key)) return "#ERR";
      const match = raw.toUpperCase().match(/^=(SUM|AVG)\(([A-H]\d+):([A-H]\d+)\)$/);
      if (!match) {
        cache.set(key, "#ERR");
        return "#ERR";
      }
      const [, fn, first, last] = match;
      const startColumn = columns.indexOf(first[0]), endColumn = columns.indexOf(last[0]);
      const startRow = Number(first.slice(1)), endRow = Number(last.slice(1));
      if (startRow < 1 || startRow > 12 || endRow < 1 || endRow > 12) {
        cache.set(key, "#ERR");
        return "#ERR";
      }
      const next = new Set(visiting);
      next.add(key);
      const values = [];
      for (let row = Math.min(startRow, endRow); row <= Math.max(startRow, endRow); row++) {
        for (let column = Math.min(startColumn, endColumn); column <= Math.max(startColumn, endColumn); column++) {
          const result = evaluateCell(columns[column] + row, next, cache);
          if (result.trim() === "" || result === "#ERR") continue;
          const value = Number(result);
          if (Number.isFinite(value)) values.push(value);
        }
      }
      const total = values.reduce((sum, value) => sum + value, 0);
      const result = String(fn === "SUM" ? total : values.length ? total / values.length : 0);
      cache.set(key, result);
      return result;
    }
    function refreshSheet(activeInput) {
      const cache = new Map();
      table.querySelectorAll("input[aria-label]").forEach(input => {
        if (input !== activeInput) input.value = evaluateCell(input.getAttribute("aria-label"), new Set(), cache);
      });
    }
    const header = document.createElement("tr");
    const corner = document.createElement("th");
    corner.textContent = "#";
    header.append(corner);
    columns.forEach(column => {
      const th = document.createElement("th");
      th.textContent = column;
      header.append(th);
    });
    table.append(header);
    for (let row = 1; row <= 12; row++) {
      const tr = document.createElement("tr");
      const label = document.createElement("th");
      label.textContent = row;
      tr.append(label);
      columns.forEach(column => {
        const td = document.createElement("td");
        const input = document.createElement("input");
        const key = column + row;
        input.setAttribute("aria-label", key);
        input.value = evaluateCell(key);
        input.addEventListener("focus", () => { input.value = cells[key] || ""; });
        input.addEventListener("input", () => {
          cells[key] = input.value;
          workspace.sheet = Object.assign({}, cells);
          refreshSheet(input);
          sheetState.textContent = "Saving…";
          scheduleWorkspaceSave(saved => {
            sheetState.textContent = saved ? "Saved on this device" : "Could not save";
            sheetState.classList.toggle("error", !saved);
          });
        });
        input.addEventListener("blur", () => refreshSheet(null));
        td.append(input);
        tr.append(td);
      });
      table.append(tr);
    }
    document.getElementById("export-csv").addEventListener("click", () => {
      saveWorkspace();
      const rows = [];
      for (let row = 1; row <= 12; row++) {
        rows.push(columns.map(column => {
          let value = cells[column + row] || "";
          if (/^[=+\-@\t\r]/.test(value)) value = "'" + value;
          return '"' + value.replace(/"/g, '""') + '"';
        }).join(","));
      }
      const blob = new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "shadow-sheet.csv";
      link.click();
      URL.revokeObjectURL(link.href);
    });
    document.getElementById("clear-sheet").addEventListener("click", () => {
      if (!confirm("Clear all cells in this tab?")) return;
      Object.keys(cells).forEach(key => delete cells[key]);
      table.querySelectorAll("input").forEach(input => { input.value = ""; });
      workspace.sheet = {};
      const saved = saveWorkspace();
      sheetState.textContent = saved ? "Cleared and saved" : "Could not save";
      sheetState.classList.toggle("error", !saved);
    });
    function parseCsv(text) {
      const rows = [];
      let row = [];
      let field = "";
      let quoted = false;
      let quoteClosed = false;
      let rowLength = 0;
      let rowCount = 0;
      let truncated = false;
      function finishField() {
        if (rowCount < 12 && rowLength < 8) row.push(field);
        else truncated = true;
        rowLength++;
        field = "";
        quoteClosed = false;
      }
      function finishRow() {
        finishField();
        if (rowCount < 12) rows.push(row);
        rowCount++;
        row = [];
        rowLength = 0;
      }
      for (let index = 0; index < text.length; index++) {
        const character = text[index];
        if (quoted) {
          if (character === '"' && text[index + 1] === '"') {
            field += '"';
            index++;
          } else if (character === '"') {
            quoted = false;
            quoteClosed = true;
          } else {
            field += character;
          }
        } else if (quoteClosed) {
          if (character === ",") finishField();
          else if (character === "\n" || character === "\r") {
            if (character === "\r" && text[index + 1] === "\n") index++;
            finishRow();
          } else {
            throw new TypeError("CSV has unexpected text after a quoted field.");
          }
        } else if (character === '"') {
          if (field !== "") throw new TypeError("CSV has a quote inside an unquoted field.");
          quoted = true;
        } else if (character === ",") {
          finishField();
        } else if (character === "\n" || character === "\r") {
          if (character === "\r" && text[index + 1] === "\n") index++;
          finishRow();
        } else {
          field += character;
        }
      }
      if (quoted) throw new TypeError("CSV file has an unclosed quoted field.");
      if (field !== "" || rowLength || row.length || quoteClosed) finishRow();
      return { rows, truncated };
    }
    const csvInput = document.getElementById("import-csv-file");
    csvInput.addEventListener("change", async () => {
      const file = csvInput.files?.[0];
      if (!file) return;
      try {
        if (file.size > 1024 * 1024) throw new TypeError("CSV file must be 1 MB or smaller.");
        const parsed = parseCsv(await file.text());
        const rows = parsed.rows;
        Object.keys(cells).forEach(key => delete cells[key]);
        rows.slice(0, 12).forEach((values, rowIndex) => {
          values.slice(0, 8).forEach((value, columnIndex) => {
            cells[columns[columnIndex] + (rowIndex + 1)] = value;
          });
        });
        workspace.sheet = Object.assign({}, cells);
        table.querySelectorAll("input[aria-label]").forEach(input => {
          input.value = evaluateCell(input.getAttribute("aria-label"));
        });
        const saved = saveWorkspace();
        sheetState.textContent = saved
          ? parsed.truncated ? "Imported first 12 × 8 cells" : "CSV imported and saved"
          : "Imported, but could not save";
        sheetState.classList.toggle("error", !saved);
      } catch (error) {
        sheetState.textContent = "CSV import failed";
        sheetState.classList.add("error");
        sheetState.title = `${error.name}: ${error.message}`;
        console.error("Shadow CSV import error:", error);
      } finally {
        csvInput.value = "";
      }
    });

    const slides = readList("slides");
    const slideHeading = document.getElementById("slide-heading");
    const slideBody = document.getElementById("slide-body");
    const slideDraft = readRecord("slideDraft");
    slideHeading.value = typeof slideDraft.title === "string" ? slideDraft.title : "";
    slideBody.value = typeof slideDraft.body === "string" ? slideDraft.body : "";
    const addSlideButton = document.getElementById("add-slide");
    let editingSlide = -1;
    function saveSlideDraft() {
      workspace.slideDraft = { title: slideHeading.value, body: slideBody.value };
      scheduleWorkspaceSave();
    }
    [slideHeading, slideBody].forEach(field => field.addEventListener("input", saveSlideDraft));
    const slideList = document.getElementById("slide-list");
    function renderSlides() {
      slideList.replaceChildren();
      if (!slides.length) {
        const empty = document.createElement("p");
        empty.className = "empty-note";
        empty.textContent = "No slides yet.";
        slideList.append(empty);
        return;
      }
      slides.forEach((slide, index) => {
        const card = document.createElement("article");
        card.className = "item-card";
        const header = document.createElement("div");
        header.className = "item-card-header";
        const title = document.createElement("strong");
        title.textContent = `${index + 1}. ${slide.title || "Untitled slide"}`;
        const body = document.createElement("p");
        body.textContent = slide.body || "No content";
        const actions = document.createElement("div");
        actions.className = "item-actions";
        const edit = document.createElement("button");
        edit.className = "secondary compact-button";
        edit.type = "button";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => {
          editingSlide = index;
          slideHeading.value = slide.title;
          slideBody.value = slide.body;
          workspace.slideDraft = { title: slide.title, body: slide.body };
          addSlideButton.textContent = "Update slide";
          saveWorkspace();
          slideHeading.focus();
        });
        const remove = document.createElement("button");
        remove.className = "secondary compact-button";
        remove.type = "button";
        remove.textContent = "Remove";
        remove.addEventListener("click", () => {
          slides.splice(index, 1);
          if (editingSlide === index) {
            editingSlide = -1;
            slideHeading.value = "";
            slideBody.value = "";
            workspace.slideDraft = { title: "", body: "" };
            addSlideButton.textContent = "Add slide";
          } else if (editingSlide > index) {
            editingSlide--;
          }
          workspace.slides = slides;
          saveWorkspace();
          renderSlides();
        });
        actions.append(edit, remove);
        header.append(title, actions);
        card.append(header, body);
        slideList.append(card);
      });
    }
    document.getElementById("add-slide").addEventListener("click", () => {
      if (!slideHeading.value.trim() && !slideBody.value.trim()) return;
      const updatedSlide = { title: slideHeading.value.trim(), body: slideBody.value.trim() };
      if (editingSlide >= 0) slides[editingSlide] = updatedSlide;
      else slides.push(updatedSlide);
      editingSlide = -1;
      addSlideButton.textContent = "Add slide";
      slideHeading.value = "";
      slideBody.value = "";
      workspace.slides = slides;
      workspace.slideDraft = { title: "", body: "" };
      saveWorkspace();
      renderSlides();
    });
    renderSlides();
    document.getElementById("clear-slides").addEventListener("click", () => {
      slides.length = 0;
      editingSlide = -1;
      addSlideButton.textContent = "Add slide";
      workspace.slides = slides;
      workspace.slideDraft = { title: "", body: "" };
      slideHeading.value = "";
      slideBody.value = "";
      saveWorkspace();
      renderSlides();
    });
    document.getElementById("download-slides").addEventListener("click", () => {
      if (!slides.length) return;
      saveWorkspace();
      const text = slides.map((slide, index) => `Slide ${index + 1}: ${slide.title}\n\n${slide.body}`).join("\n\n---\n\n");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
      link.download = "shadow-slides.txt";
      link.click();
      URL.revokeObjectURL(link.href);
    });

    const driveInput = document.getElementById("drive-files");
    const driveList = document.getElementById("drive-list");
    driveInput.addEventListener("change", () => {
      driveList.replaceChildren();
      Array.from(driveInput.files || []).forEach(file => {
        const item = document.createElement("div");
        item.className = "item-card";
        const name = document.createElement("strong");
        name.textContent = file.name;
        const size = document.createElement("p");
        size.textContent = `${Math.max(1, Math.round(file.size / 1024))} KB · not uploaded`;
        item.append(name, size);
        driveList.append(item);
      });
      if (!driveInput.files.length) {
        const empty = document.createElement("p");
        empty.className = "empty-note";
        empty.textContent = "No files selected.";
        driveList.append(empty);
      }
    });
    document.getElementById("clear-files").addEventListener("click", () => {
      driveInput.value = "";
      driveList.replaceChildren();
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "No files selected.";
      driveList.append(empty);
    });

    const events = readList("events");
    const eventList = document.getElementById("event-list");
    const eventTitle = document.getElementById("event-title");
    const eventDate = document.getElementById("event-date");
    const eventSubmitButton = document.querySelector("#event-form button[type='submit']");
    let editingEvent = -1;
    const savedEventDraft = readRecord("eventDraft");
    eventTitle.value = typeof savedEventDraft.title === "string" ? savedEventDraft.title : "";
    eventDate.value = typeof savedEventDraft.date === "string" ? savedEventDraft.date : "";
    function renderEvents() {
      eventList.replaceChildren();
      if (!events.length) {
        const empty = document.createElement("p");
        empty.className = "empty-note";
        empty.textContent = "No events or tasks.";
        eventList.append(empty);
        return;
      }
      events.forEach((item, index) => {
        const card = document.createElement("article");
        card.className = "item-card";
        const header = document.createElement("div");
        header.className = "item-card-header";
        const heading = document.createElement("strong");
        heading.textContent = item.title;
        const time = document.createElement("p");
        time.textContent = item.date ? new Date(item.date).toLocaleString() : "No date set";
        const actions = document.createElement("div");
        actions.className = "item-actions";
        const edit = document.createElement("button");
        edit.className = "secondary compact-button";
        edit.type = "button";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => {
          editingEvent = index;
          eventTitle.value = item.title;
          eventDate.value = item.date;
          workspace.eventDraft = { title: item.title, date: item.date };
          eventSubmitButton.textContent = "Update event";
          saveWorkspace();
          eventTitle.focus();
        });
        const remove = document.createElement("button");
        remove.className = "secondary compact-button";
        remove.type = "button";
        remove.textContent = "Remove";
        remove.addEventListener("click", () => {
          events.splice(index, 1);
          if (editingEvent === index) {
            editingEvent = -1;
            eventTitle.value = "";
            eventDate.value = "";
            workspace.eventDraft = { title: "", date: "" };
            eventSubmitButton.textContent = "Add event";
          } else if (editingEvent > index) {
            editingEvent--;
          }
          workspace.events = events;
          saveWorkspace();
          renderEvents();
        });
        actions.append(edit, remove);
        header.append(heading, actions);
        card.append(header, time);
        eventList.append(card);
      });
    }
    function saveEventDraft() {
      workspace.eventDraft = { title: eventTitle.value, date: eventDate.value };
      scheduleWorkspaceSave();
    }
    [eventTitle, eventDate].forEach(field => field.addEventListener("input", saveEventDraft));
    renderEvents();
    document.getElementById("event-form").addEventListener("submit", event => {
      event.preventDefault();
      if (!eventTitle.value.trim()) return;
      const updatedEvent = { title: eventTitle.value.trim(), date: eventDate.value };
      if (editingEvent >= 0) events[editingEvent] = updatedEvent;
      else events.push(updatedEvent);
      editingEvent = -1;
      eventTitle.value = "";
      eventDate.value = "";
      eventSubmitButton.textContent = "Add event";
      workspace.events = events;
      workspace.eventDraft = { title: "", date: "" };
      saveWorkspace();
      renderEvents();
    });

    const mailFields = ["mail-to", "mail-subject", "mail-body"].map(id => document.getElementById(id));
    const savedMail = readRecord("mail");
    mailFields[0].value = typeof savedMail.to === "string" ? savedMail.to : "";
    mailFields[1].value = typeof savedMail.subject === "string" ? savedMail.subject : "";
    mailFields[2].value = typeof savedMail.body === "string" ? savedMail.body : "";
    function saveMailDraft() {
      workspace.mail = { to: mailFields[0].value, subject: mailFields[1].value, body: mailFields[2].value };
      scheduleWorkspaceSave();
    }
    mailFields.forEach(field => field.addEventListener("input", saveMailDraft));
    document.getElementById("mail-form").addEventListener("submit", event => event.preventDefault());
    document.getElementById("clear-mail").addEventListener("click", () => {
      mailFields.forEach(field => { field.value = ""; });
      workspace.mail = { to: "", subject: "", body: "" };
      saveMailDraft();
      saveWorkspace();
    });

    document.getElementById("map-form").addEventListener("submit", event => {
      event.preventDefault();
      const query = document.getElementById("map-query").value.trim();
      if (!query) return;
      window.open("https://www.openstreetmap.org/search?query=" + encodeURIComponent(query), "_blank", "noopener,noreferrer");
    });

    const meetingStart = document.getElementById("meeting-start");
    const meetingStop = document.getElementById("meeting-stop");
    const meetingStatus = document.getElementById("meeting-status");
    const meetingDetail = document.getElementById("meeting-detail");
    [meetingStart, meetingStop].forEach(button => button.addEventListener("click", () => {
      const active = button === meetingStart;
      meetingStatus.textContent = active ? "UI demo active — no connection" : "No demo room active";
      meetingDetail.textContent = active ? "Camera and microphone remain off. No media or network connection is made." : "Start a local UI demo to see the meeting controls. No media or network connection will be made.";
      meetingStart.disabled = active;
      meetingStop.disabled = !active;
    }));

    const formQuestion = document.getElementById("form-question");
    const formAnswer = document.getElementById("form-answer");
    const savedForm = readRecord("form");
    formQuestion.value = typeof savedForm.question === "string" ? savedForm.question : "";
    formAnswer.value = typeof savedForm.answer === "string" ? savedForm.answer : "";
    function saveFormData() {
      workspace.form = { question: formQuestion.value, answer: formAnswer.value };
      scheduleWorkspaceSave();
    }
    [formQuestion, formAnswer].forEach(field => field.addEventListener("input", saveFormData));
    if (formQuestion.value.trim()) {
      document.getElementById("form-question-preview").textContent = formQuestion.value;
      document.getElementById("form-preview").classList.add("visible");
      if (formAnswer.value) document.getElementById("form-result").textContent = "Saved on this device — not sent.";
    }
    document.getElementById("form-builder").addEventListener("submit", event => {
      event.preventDefault();
      document.getElementById("form-question-preview").textContent = formQuestion.value;
      document.getElementById("form-preview").classList.add("visible");
      document.getElementById("form-result").textContent = "";
      saveFormData();
    });
    document.getElementById("answer-form").addEventListener("submit", event => {
      event.preventDefault();
      saveFormData();
      saveWorkspace();
      document.getElementById("form-result").textContent = "Saved on this device — not sent.";
    });

    const chatBox = document.getElementById("chat-box");
    const chatMessages = readList("chat");
    const chatField = document.getElementById("chat-message");
    const savedChatDraft = workspace.chatDraft;
    chatField.value = typeof savedChatDraft === "string" ? savedChatDraft : "";
    function renderChat() {
      chatBox.replaceChildren();
      if (!chatMessages.length) {
        const empty = document.createElement("p");
        empty.className = "empty-note";
        empty.id = "chat-empty";
        empty.textContent = "No saved messages yet.";
        chatBox.append(empty);
        return;
      }
      chatMessages.forEach(text => {
        const message = document.createElement("div");
        message.className = "chat-message";
        message.textContent = text;
        chatBox.append(message);
      });
    }
    chatField.addEventListener("input", () => {
      workspace.chatDraft = chatField.value;
      scheduleWorkspaceSave();
    });
    renderChat();
    document.getElementById("chat-form").addEventListener("submit", event => {
      event.preventDefault();
      if (!chatField.value.trim()) return;
      chatMessages.push(chatField.value.trim());
      workspace.chat = chatMessages;
      workspace.chatDraft = "";
      chatField.value = "";
      saveWorkspace();
      renderChat();
      chatBox.scrollTop = chatBox.scrollHeight;
    });
    document.getElementById("clear-chat").addEventListener("click", () => {
      chatMessages.length = 0;
      workspace.chat = chatMessages;
      workspace.chatDraft = "";
      chatField.value = "";
      saveWorkspace();
      renderChat();
    });

    document.getElementById("assistant-search-form").addEventListener("submit", event => {
      event.preventDefault();
      openSearch(document.getElementById("assistant-query").value);
    });

    const photoInput = document.getElementById("photo-files");
    const photoGrid = document.getElementById("photo-grid");
    const photoState = document.getElementById("photo-state");
    const photoUrls = new Set();
    photoInput.addEventListener("change", () => {
      const selected = Array.from(photoInput.files || []).filter(file => file.type.startsWith("image/"));
      let skipped = Array.from(photoInput.files || []).length - selected.length;
      const available = Math.max(0, 6 - photoUrls.size);
      selected.slice(0, available).forEach(file => {
        if (file.size > 8 * 1024 * 1024) {
          skipped++;
          return;
        }
        const url = URL.createObjectURL(file);
        photoUrls.add(url);
        const tile = document.createElement("div");
        tile.className = "photo-tile";
        const image = document.createElement("img");
        image.src = url;
        image.alt = file.name;
        image.loading = "lazy";
        image.decoding = "async";
        const caption = document.createElement("span");
        caption.textContent = file.name;
        tile.append(image, caption);
        photoGrid.append(tile);
      });
      skipped += Math.max(0, selected.length - available);
      photoState.textContent = skipped ? `${skipped} file(s) skipped; maximum 6 images, 8 MB each` : `${photoUrls.size} preview(s)`;
      photoInput.value = "";
    });
    function clearPhotos() {
      photoUrls.forEach(url => URL.revokeObjectURL(url));
      photoUrls.clear();
      photoGrid.replaceChildren();
      photoState.textContent = "Previews cleared";
    }
    document.getElementById("clear-photos").addEventListener("click", clearPhotos);
    window.addEventListener("pagehide", clearPhotos);

    const privacyState = document.getElementById("privacy-state");
    const backupLink = document.getElementById("backup-workspace");
    backupLink.addEventListener("click", () => {
      try {
        saveWorkspace();
        const backup = new Blob([JSON.stringify(workspace, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(backup);
        const link = document.createElement("a");
        link.href = url;
        link.download = `shadow-workspace-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        privacyState.textContent = "Backup downloaded";
        privacyState.classList.remove("error");
        privacyState.title = "";
      } catch (error) {
        privacyState.textContent = "Could not create backup";
        privacyState.classList.add("error");
        privacyState.title = `${error.name}: ${error.message}`;
        console.error("Shadow backup error:", error);
      }
    });

    function validateBackup(value) {
      if (!value || Array.isArray(value) || typeof value !== "object" || value.version !== 1) {
        throw new TypeError("Unsupported backup file.");
      }
      const clean = { version: 1 };
      const textRecord = (key, fields) => {
        if (value[key] === undefined) return;
        const record = value[key];
        if (!record || Array.isArray(record) || typeof record !== "object") throw new TypeError(`Invalid ${key} data.`);
        const result = {};
        fields.forEach(field => {
          if (typeof record[field] !== "string") throw new TypeError(`Invalid ${key}.${field} value.`);
          result[field] = record[field];
        });
        clean[key] = result;
      };
      textRecord("doc", ["title", "text"]);
      textRecord("slideDraft", ["title", "body"]);
      textRecord("eventDraft", ["title", "date"]);
      textRecord("mail", ["to", "subject", "body"]);
      textRecord("form", ["question", "answer"]);
      if (value.sheet !== undefined) {
        if (!value.sheet || Array.isArray(value.sheet) || typeof value.sheet !== "object") throw new TypeError("Invalid sheet data.");
        const sheet = {};
        Object.entries(value.sheet).forEach(([cell, content]) => {
          if (!/^[A-H](?:[1-9]|1[0-2])$/.test(cell) || typeof content !== "string") throw new TypeError("Invalid spreadsheet cell.");
          sheet[cell] = content;
        });
        clean.sheet = sheet;
      }
      if (value.slides !== undefined) {
        if (!Array.isArray(value.slides) || value.slides.length > 500) throw new TypeError("Invalid slides list.");
        clean.slides = value.slides.map(slide => {
          if (!slide || typeof slide.title !== "string" || typeof slide.body !== "string") throw new TypeError("Invalid slide.");
          return { title: slide.title, body: slide.body };
        });
      }
      if (value.events !== undefined) {
        if (!Array.isArray(value.events) || value.events.length > 1000) throw new TypeError("Invalid events list.");
        clean.events = value.events.map(item => {
          if (!item || typeof item.title !== "string" || typeof item.date !== "string") throw new TypeError("Invalid event.");
          return { title: item.title, date: item.date };
        });
      }
      if (value.chat !== undefined) {
        if (!Array.isArray(value.chat) || value.chat.length > 2000 || value.chat.some(message => typeof message !== "string")) {
          throw new TypeError("Invalid chat history.");
        }
        clean.chat = value.chat;
      }
      if (value.chatDraft !== undefined) {
        if (typeof value.chatDraft !== "string") throw new TypeError("Invalid chat draft.");
        clean.chatDraft = value.chatDraft;
      }
      return clean;
    }

    function replaceWorkspace(restored) {
      const previous = Object.assign({}, workspace);
      Object.keys(workspace).forEach(key => delete workspace[key]);
      Object.assign(workspace, restored);
      if (saveWorkspace()) return true;
      Object.keys(workspace).forEach(key => delete workspace[key]);
      Object.assign(workspace, previous);
      return false;
    }

    const BACKUP_ITERATIONS = 310000;
    const BACKUP_AAD = new TextEncoder().encode("shadow-encrypted-backup:v1");
    function requireWebCrypto() {
      if (!globalThis.crypto?.subtle || !globalThis.crypto.getRandomValues) {
        throw new Error("Encrypted backups require a browser with Web Crypto on HTTPS or localhost.");
      }
    }
    async function deriveBackupKey(passphrase, salt, usage) {
      const material = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(passphrase),
        "PBKDF2",
        false,
        ["deriveKey"]
      );
      return crypto.subtle.deriveKey(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations: BACKUP_ITERATIONS },
        material,
        { name: "AES-GCM", length: 256 },
        false,
        [usage]
      );
    }
    function bytesToBase64(bytes) {
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      return btoa(binary);
    }
    function base64ToBytes(value) {
      if (typeof value !== "string" || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
        throw new TypeError("Encrypted backup contains invalid binary data.");
      }
      const binary = atob(value);
      return Uint8Array.from(binary, character => character.charCodeAt(0));
    }
    function validateEncryptedBackup(value) {
      if (
        !value ||
        Array.isArray(value) ||
        typeof value !== "object" ||
        value.format !== "shadow-encrypted-backup" ||
        value.version !== 1 ||
        value.algorithm !== "AES-GCM" ||
        value.kdf !== "PBKDF2-SHA-256" ||
        value.iterations !== BACKUP_ITERATIONS
      ) {
        throw new TypeError("Unsupported encrypted backup format.");
      }
      const salt = base64ToBytes(value.salt);
      const iv = base64ToBytes(value.iv);
      const ciphertext = base64ToBytes(value.ciphertext);
      if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16 || ciphertext.length > 6 * 1024 * 1024) {
        throw new TypeError("Encrypted backup data has invalid size.");
      }
      return { salt, iv, ciphertext };
    }

    const backupPassphrase = document.getElementById("backup-passphrase");
    const backupPassphraseConfirm = document.getElementById("backup-passphrase-confirm");
    document.getElementById("download-encrypted-backup").addEventListener("click", async event => {
      const button = event.currentTarget;
      const passphrase = backupPassphrase.value;
      try {
        requireWebCrypto();
        if (passphrase.length < 12) throw new TypeError("Use a passphrase with at least 12 characters.");
        if (passphrase !== backupPassphraseConfirm.value) throw new TypeError("The passphrases do not match.");
        button.disabled = true;
        privacyState.textContent = "Encrypting backup…";
        privacyState.classList.remove("error");
        privacyState.title = "";
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveBackupKey(passphrase, salt, "encrypt");
        const plaintext = new TextEncoder().encode(JSON.stringify(workspace));
        const ciphertext = await crypto.subtle.encrypt(
          { name: "AES-GCM", iv, additionalData: BACKUP_AAD },
          key,
          plaintext
        );
        const backup = {
          format: "shadow-encrypted-backup",
          version: 1,
          algorithm: "AES-GCM",
          kdf: "PBKDF2-SHA-256",
          iterations: BACKUP_ITERATIONS,
          salt: bytesToBase64(salt),
          iv: bytesToBase64(iv),
          ciphertext: bytesToBase64(new Uint8Array(ciphertext))
        };
        const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `shadow-encrypted-backup-${new Date().toISOString().slice(0, 10)}.shadow.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        privacyState.textContent = "Encrypted backup downloaded";
        privacyState.title = "";
      } catch (error) {
        privacyState.textContent = "Encrypted backup not created";
        privacyState.classList.add("error");
        privacyState.title = `${error.name}: ${error.message}`;
        console.error("Shadow encrypted backup error:", error);
      } finally {
        button.disabled = false;
        backupPassphrase.value = "";
        backupPassphraseConfirm.value = "";
      }
    });

    const encryptedRestoreInput = document.getElementById("restore-encrypted-file");
    document.getElementById("restore-encrypted-backup").addEventListener("click", async event => {
      const button = event.currentTarget;
      const file = encryptedRestoreInput.files?.[0];
      const passphrase = backupPassphrase.value;
      try {
        requireWebCrypto();
        if (!file) throw new TypeError("Choose an encrypted backup file first.");
        if (file.size > 8 * 1024 * 1024) throw new TypeError("Encrypted backup must be 8 MB or smaller.");
        if (passphrase.length < 12) throw new TypeError("Enter the backup passphrase (at least 12 characters).");
        button.disabled = true;
        privacyState.textContent = "Decrypting backup…";
        privacyState.classList.remove("error");
        privacyState.title = "";
        const encrypted = validateEncryptedBackup(JSON.parse(await file.text()));
        const key = await deriveBackupKey(passphrase, encrypted.salt, "decrypt");
        const cleartext = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: encrypted.iv, additionalData: BACKUP_AAD },
          key,
          encrypted.ciphertext
        );
        const restored = validateBackup(JSON.parse(new TextDecoder().decode(cleartext)));
        if (!replaceWorkspace(restored)) throw new Error("The browser could not save the restored backup.");
        privacyState.textContent = "Encrypted backup restored";
        privacyState.classList.remove("error");
        privacyState.title = "";
        location.reload();
      } catch (error) {
        privacyState.textContent = error.name === "OperationError"
          ? "Decryption failed — check the passphrase or file"
          : "Encrypted backup not restored";
        privacyState.classList.add("error");
        privacyState.title = `${error.name}: ${error.message}`;
        console.error("Shadow encrypted restore error:", error);
      } finally {
        button.disabled = false;
        backupPassphrase.value = "";
        backupPassphraseConfirm.value = "";
        encryptedRestoreInput.value = "";
      }
    });

    const restoreInput = document.getElementById("restore-workspace");
    restoreInput.addEventListener("change", async () => {
      const file = restoreInput.files?.[0];
      if (!file) return;
      try {
        if (!file.name.toLowerCase().endsWith(".json") || file.size > 5 * 1024 * 1024) {
          throw new TypeError("Choose a JSON backup smaller than 5 MB.");
        }
        const restored = validateBackup(JSON.parse(await file.text()));
        if (!replaceWorkspace(restored)) throw new Error("The browser could not save the restored backup.");
        privacyState.textContent = "Backup restored";
        privacyState.classList.remove("error");
        privacyState.title = "";
        location.reload();
      } catch (error) {
        privacyState.textContent = "Backup not restored";
        privacyState.classList.add("error");
        privacyState.title = `${error.name}: ${error.message}`;
        console.error("Shadow restore error:", error);
      } finally {
        restoreInput.value = "";
      }
    });

    document.getElementById("erase-workspace").addEventListener("click", () => {
      if (!confirm("Permanently erase all saved Shadow workspace data from this browser?")) return;
      try {
        if (pendingSave !== null) {
          clearTimeout(pendingSave);
          pendingSave = null;
        }
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
      } catch (error) {
        privacyState.textContent = "Could not erase saved data";
        privacyState.classList.add("error");
        privacyState.title = `${error.name}: ${error.message}`;
        console.error("Shadow erase error:", error);
      }
    });
