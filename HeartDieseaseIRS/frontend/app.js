// --- RUNTIME APPLICATION STATE MANAGER ---
let searchState = {
    query: "",
    filters: { type: "all", date: "all" },
    activeResults: [], // This will now be filled dynamically by your Lucene backend
    currentPage: 1,
    pageSize: 3,
    dashboardVisible: false
};

// --- MEDICAL SPELLING CORRECTION LEXICON ---
const spellDictionary = { 
    "hart": "heart", 
    "diesease": "disease", 
    "symtom": "symptom", 
    "cholestrol": "cholesterol", 
    "cardiacc": "cardiac", 
    "hypertention": "hypertension" 
};

// --- DOM REGISTRY CACHE ---
const globalSearchInput = document.getElementById("globalSearchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const toggleDashboardBtn = document.getElementById("toggleDashboardBtn");
const analyticsDashboard = document.getElementById("analyticsDashboard");
const filterDate = document.getElementById("filterDate");
const resetAllFilters = document.getElementById("resetAllFilters");
const serpResultsContainer = document.getElementById("serpResultsContainer");
const totalResultsBadge = document.getElementById("totalResultsBadge");
const executionSpeed = document.getElementById("executionSpeed");
const spellCorrectionWrapper = document.getElementById("spellCorrectionWrapper");
const suggestedKeywordLink = document.getElementById("suggestedKeywordLink");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const pageProgressIndicator = document.getElementById("pageProgressIndicator");
const appLogo = document.getElementById("appLogo");

// --- INTERACTIVE EVENT MATRIX ---
globalSearchInput.addEventListener("input", handleSearchTyping);
clearSearchBtn.addEventListener("click", resetQueryInput);
toggleDashboardBtn.addEventListener("click", toggleDashboardView);

// Frontend filter bindings
filterDate.addEventListener("change", (e) => { searchState.filters.date = e.target.value; filterAndRenderView(); });
resetAllFilters.addEventListener("click", absoluteReset);
suggestedKeywordLink.addEventListener("click", applySpellFix);
appLogo.addEventListener("click", absoluteReset);

prevPageBtn.addEventListener("click", () => { if (searchState.currentPage > 1) { searchState.currentPage--; renderSERPView(); } });
nextPageBtn.addEventListener("click", () => { if (searchState.currentPage < Math.ceil(searchState.activeResults.length / searchState.pageSize)) { searchState.currentPage++; renderSERPView(); } });

// --- INSTANT DEBOUNCED SEARCH EXECUTION ---
let typingTimer;
function handleSearchTyping() {
    searchState.query = globalSearchInput.value.trim();
    clearSearchBtn.classList.toggle("hidden", searchState.query === "");
    
    clearTimeout(typingTimer);
    // Debounce processing to prevent hitting the backend on every single keystroke
    typingTimer = setTimeout(executePipeline, 250); 
}

function resetQueryInput() {
    globalSearchInput.value = "";
    searchState.query = "";
    clearSearchBtn.classList.add("hidden");
    executePipeline();
}

function toggleDashboardView() {
    searchState.dashboardVisible = !searchState.dashboardVisible;
    analyticsDashboard.classList.toggle("hidden", !searchState.dashboardVisible);
    toggleDashboardBtn.classList.toggle("active-btn", searchState.dashboardVisible);
    if(searchState.dashboardVisible) renderMetricsDashboard();
}

function applySpellFix() {
    const fixedTerm = spellDictionary[searchState.query.toLowerCase()];
    if(fixedTerm) {
        globalSearchInput.value = fixedTerm;
        searchState.query = fixedTerm;
        executePipeline();
    }
}

// --- DYNAMIC PIPELINE QUERY PROCESSOR (HITS BACKEND REST API) ---
function executePipeline() {
    const markStart = performance.now();
    searchState.currentPage = 1;

    // Check frontend spelling correction suggestions
    evaluateSpellingCorrection();

    // If query box is entirely empty, clean up the view and skip the request
    if (searchState.query === "") {
        searchState.activeResults = [];
        const markEnd = performance.now();
        executionSpeed.textContent = `in ${(markEnd - markStart).toFixed(2)}ms`;
        totalResultsBadge.textContent = "0 hits";
        renderSERPView();
        if(searchState.dashboardVisible) renderMetricsDashboard();
        return;
    }

    // Hit your local Spring Boot Lucene REST endpoint
    fetch(`http://localhost:8080/api/search?q=${encodeURIComponent(searchState.query)}`)
        .then(response => {
            if (!response.ok) throw new Error("Backend response error");
            return response.json();
        })
        .then(backendDocs => {
            // Map Lucene's response fields cleanly to fit your existing UI rendering structure
            searchState.rawDownloadedResults = backendDocs.map(doc => ({
                id: doc.docId,
                title: doc.title,
                snippet: `Document Source: ${doc.source}. This medical analysis focuses on heart conditions, risk metrics, and relevant clinical studies found within the collection.`,
                category: doc.type ? doc.type.toLowerCase() : "research", // Matches selection filters
                date: doc.year ? `${doc.year}-01-01` : "2026-01-01",
                type: doc.path && doc.path.endsWith('.html') ? 'html' : 'pdf',
                path: doc.path || "",
                score: parseFloat(doc.score)
            }));

            // Pass down to execution pipeline filters
            filterAndRenderView(markStart);
        })
        .catch(error => {
            console.error("API Fetch Failure:", error);
            serpResultsContainer.innerHTML = `
                <div style="text-align:center; padding:4rem; color: #dc2626;">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size:3rem; margin-bottom:1rem;"></i>
                    <p style="font-weight:600;">Unable to connect to Medical Search Engine</p>
                    <p style="font-size:0.85rem; margin-top:0.25rem;">Please ensure that your Spring Boot application (SearchApiController) is actively running on port 8080.</p>
                </div>`;
        });
}

// --- CLIENT SIDE SIDEBAR FILTER FILTERING ---
function filterAndRenderView(startTimeMarker = null) {
    const start = startTimeMarker ? startTimeMarker : performance.now();
    const dataPool = searchState.rawDownloadedResults || [];

    // Filter results using your UI Sidebar controls
    searchState.activeResults = dataPool.filter(doc => {
        const matchesType = searchState.filters.type === "all" || doc.type === searchState.filters.type;

        let matchesDate = true;
        if (searchState.filters.date !== "all") {
            const docYear = doc.date.split("-")[0];
            matchesDate = docYear === searchState.filters.date;
        }

        return matchesType && matchesDate;
    });

    const end = performance.now();
    executionSpeed.textContent = `in ${(end - start).toFixed(2)}ms`;
    totalResultsBadge.textContent = `${searchState.activeResults.length} hit${searchState.activeResults.length === 1 ? '' : 's'}`;

    renderSERPView();
    if(searchState.dashboardVisible) renderMetricsDashboard();
}

// --- VISUAL HIGHLIGHTER & UI PRINTER ---
function generateDynamicHighlight(sourceString, keyword) {
    if (!keyword) return sourceString;
    const sanitizedKeyword = keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const matchRegex = new RegExp(`(${sanitizedKeyword})`, 'gi');
    return sourceString.replace(matchRegex, `<mark class="match-highlight">$1</mark>`);
}

function renderSERPView() {
    serpResultsContainer.innerHTML = "";
    const totalItems = searchState.activeResults.length;

    if (totalItems === 0) {
        serpResultsContainer.innerHTML = `
            <div style="text-align:center; padding:4rem; color:var(--text-secondary);">
                <i class="fa-regular fa-folder-open" style="font-size:3rem; margin-bottom:1rem; color:var(--text-hint);"></i>
                <p style="font-weight:600;">No Medical Documents Found</p>
                <p style="font-size:0.85rem; color:var(--text-hint); margin-top:0.25rem;">Try broader medical terms, adjust the publication window, or check the spelling of your query.</p>
            </div>`;
        updatePaginationDisplay(0);
        return;
    }

    const startPosition = (searchState.currentPage - 1) * searchState.pageSize;
    const sliceBoundary = Math.min(startPosition + searchState.pageSize, totalItems);
    const visibleDocs = searchState.activeResults.slice(startPosition, sliceBoundary);

    visibleDocs.forEach((doc, loopIdx) => {
        const cardNode = document.createElement("div");
        cardNode.className = "doc-card";
        cardNode.style.animationDelay = `${loopIdx * 50}ms`;

        const renderingTitle = generateDynamicHighlight(doc.title, searchState.query);
        const renderingSnippet = generateDynamicHighlight(doc.snippet, searchState.query);
        const formatStyleClass = doc.type === 'pdf' ? 'format-badge-pdf' : 'format-badge-html';
        const typeLabel = doc.type === 'pdf' ? 'PDF' : 'HTML';
        const typeIconClass = doc.type === 'pdf' ? 'fa-regular fa-file-pdf' : 'fa-regular fa-file-code';
        const categoryLabel = doc.category.charAt(0).toUpperCase() + doc.category.slice(1);
        const docHref = doc.path ? doc.path : "#";

        cardNode.innerHTML = `
            <div class="doc-header-row">
                <a href="${docHref}" class="doc-title" target="_blank" rel="noopener noreferrer">${renderingTitle}</a>
                <span class="score-badge"><i class="fa-solid fa-bullseye"></i> Score: ${doc.score.toFixed(4)}</span>
            </div>
            <p class="doc-snippet">${renderingSnippet}</p>
            <div class="doc-footer-meta">
                <span class="meta-pill ${formatStyleClass}"><i class="${typeIconClass}"></i> ${typeLabel}</span>
                <span class="meta-pill category-badge"><i class="fa-solid fa-stethoscope"></i> ${categoryLabel}</span>
                <span class="meta-pill"><i class="fa-regular fa-calendar"></i> Published: ${doc.date.split('-')[0]}</span>
                <span class="meta-pill meta-id"><i class="fa-solid fa-hashtag"></i> DOC-${String(doc.id).padStart(3, '0')}</span>
            </div>
        `;
        serpResultsContainer.appendChild(cardNode);
    });

    updatePaginationDisplay(totalItems);
}

// --- NLP RECOGNITION ANALYZER ---
function evaluateSpellingCorrection() {
    const inputClean = searchState.query.toLowerCase();
    if(spellDictionary[inputClean]) {
        suggestedKeywordLink.textContent = spellDictionary[inputClean];
        spellCorrectionWrapper.classList.remove("hidden");
    } else {
        spellCorrectionWrapper.classList.add("hidden");
    }
}

// --- RENDER DYNAMIC CSS ANALYTICS PANEL ---
function renderMetricsDashboard() {
    const yearChart = document.getElementById("yearChart");
    const typeChart = document.getElementById("typeChart");
    const topDocumentsContainer = document.getElementById("topDocumentsContainer");

    const yearCounts = {};
    for (let y = 1990; y <= 2026; y++) yearCounts[y] = 0;

    let pdfCount = 0;
    searchState.activeResults.forEach(d => {
        const year = parseInt(d.date.split("-")[0], 10);
        if (year >= 1990 && year <= 2026) yearCounts[year]++;
        if (d.type === "pdf") pdfCount++;
    });

    const maxItems = searchState.activeResults.length || 1;
    const yearsWithData = [];
    for (let y = 2026; y >= 1990; y--) {
        if (yearCounts[y] > 0) yearsWithData.push(y);
    }

    yearChart.innerHTML = yearsWithData.map(year => `
        <div class="chart-row">
            <span class="chart-label">${year}</span>
            <div class="chart-track"><div class="chart-fill" style="width: ${(yearCounts[year] / maxItems) * 100}%"></div></div>
            <span class="chart-value">${yearCounts[year]}</span>
        </div>
    `).join("");

    typeChart.innerHTML = `
        <div class="chart-row">
            <span class="chart-label">PDF</span>
            <div class="chart-track"><div class="chart-fill" style="width: ${(pdfCount / maxItems) * 100}%; background:var(--brand-primary);"></div></div>
            <span class="chart-value">${pdfCount}</span>
        </div>
    `;

    const topThree = [...searchState.activeResults]
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

    if (topThree.length === 0) {
        topDocumentsContainer.innerHTML = `
            <p style="font-size:0.85rem; color:var(--text-hint); margin:0;">No scored documents in current results.</p>`;
        return;
    }

topDocsContainer.innerHTML = topThree.map((doc, idx) => `
    <div class="mini-top-doc-item" style="display: flex; flex-direction: column; padding: 0.25rem 0; border-bottom: 1px solid rgba(0,0,0,0.04);">
        
        <div style="width: 100%; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 0.8rem; line-height: 1.3; margin-bottom: 0.15rem;">
            <span style="font-weight: 800; color: #dc2626; margin-right: 0.25rem;">#${idx + 1}</span>
            <span style="font-weight: 600; color: #334155;" title="${doc.title}">${doc.title}</span>
        </div>
        
        <div style="display: flex; align-items: center; gap: 0.6rem; font-size: 0.7rem; color: #64748b;">
            <span style="display: inline-flex; align-items: center; gap: 0.20rem;">
                <i class="fa-regular fa-calendar"></i> ${doc.date ? doc.date.split('-')[0] : 'N/A'}
            </span>
            <span style="background: rgba(220, 38, 38, 0.08); color: #dc2626; padding: 0.05rem 0.3rem; border-radius: 3px; font-weight: 700; display: inline-flex; align-items: center; gap: 0.15rem;">
                <i class="fa-solid fa-star" style="font-size: 0.55rem;"></i> ${doc.score.toFixed(4)}
            </span>
        </div>

    </div>
`).join('');
}

// --- STRUCTURAL PAGINATION BAR CONTROLLER ---
function updatePaginationDisplay(totalHits) {
    const absolutePages = Math.ceil(totalHits / searchState.pageSize) || 1;
    pageProgressIndicator.textContent = `Page ${searchState.currentPage} of ${absolutePages}`;
    prevPageBtn.disabled = searchState.currentPage === 1;
    nextPageBtn.disabled = searchState.currentPage === absolutePages;
}

function absoluteReset() {
    globalSearchInput.value = "";
    searchState.query = "";
    searchState.filters.date = "all";
    filterDate.value = "all";
    clearSearchBtn.classList.add("hidden");
    executePipeline();
}

// Initialization sequence
executePipeline();