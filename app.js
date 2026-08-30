        // ================================================================
        //  CONFIG
        // ================================================================
        const APP_ID = "340eYlUP0BvjYtAqijQUI";
        const SYMBOL = "1HZ100V";
        const WS_URL = `wss://api.derivws.com/trading/v1/options/ws/public?app_id=${APP_ID}`;

        const MAX_HISTORY_COUNT = 1000;
        const MAX_SIGNAL_RECORDS = 10;
        const RESULT_DURATION_KEY = 'digit_result_tick_duration';
        let historyCount = 1000;
        let resultTickDuration = 1;
        const LEVELS = 10; // 0 … 9
        const TICK_SIZE = 0.01; // 2 decimal places = 1 tick

        // ================================================================
        //  STATE (FIFO)
        // ================================================================
        let prices = []; // FIFO queue of raw prices (2dp)
        let priceDiffs = []; // FIFO queue of signed differences (2dp)
        let currentPrice = 0;
        let previousPrice = null;
        let socket = null;
        let currentLang = 'sw';
        let isConnected = false;
        let pendingSignal = null;
        let pendingAskHoriSignal = null;
        let pendingInMathSignal = null;
        let signalRecords = [];
        let askHoriRecords = [];
        let inMathRecords = [];

        // computed stats (cached)
        let overProbs = new Array(LEVELS).fill(0);
        let underProbs = new Array(LEVELS).fill(0);
        let avgUp = 0;
        let avgDown = 0;
        let avgDigit = 0;
        let digitStats = {
            variance: 0,
            standardDeviation: 0,
            chiSquare: 0,
            autocorrelation: 0,
            highPct: 0,
            lowPct: 0,
            evenPct: 0,
            oddPct: 0
        };
        let advancedStats = {
            currentDigit: null,
            repeatPct: 0,
            currentStreak: 0,
            currentGroup: '-',
            avgDelta: 0,
            avgAbsDelta: 0,
            positiveDeltaPct: 0,
            evenJumpPct: 0,
            rollingVolatility: 0,
            transitions: []
        };

        // ================================================================
        //  DOM REFS
        // ================================================================
        const livePriceEl = document.getElementById('livePrice');
        const statusBadge = document.getElementById('statusBadge');
        const statusText = statusBadge.querySelector('span:last-child');
        const tickCountEl = document.getElementById('tickCount');
        const lastMoveLabel = document.getElementById('lastMoveLabel');
        const avgUpEl = document.getElementById('avgUp');
        const avgDownEl = document.getElementById('avgDown');
        const avgDigitOverEl = document.getElementById('avgDigitOver');
        const avgDigitUnderEl = document.getElementById('avgDigitUnder');
        const overBarsEl = document.getElementById('overBars');
        const underBarsEl = document.getElementById('underBars');
        const overGridEl = document.getElementById('overGrid');
        const underGridEl = document.getElementById('underGrid');
        const windowInput = document.getElementById('windowInput');
        const ouContainerEl = document.getElementById('ouContainer');
        const statsSummaryEl = document.getElementById('statsSummary');
        const transitionMatrixEl = document.getElementById('transitionMatrix');
        const matrixCurrentEl = document.getElementById('matrixCurrent');
        const advancedMetricsEl = document.getElementById('advancedMetrics');
        const predictionListEl = document.getElementById('predictionList');
        const engineMetaEl = document.getElementById('engineMeta');
        const engineRegimeEl = document.getElementById('engineRegime');
        const engineSignalEl = document.getElementById('engineSignal');
        const engineMetricsEl = document.getElementById('engineMetrics');
        const predictionEngineEl = document.getElementById('predictionEngine');
        const engineToggleBtn = document.getElementById('engineToggleBtn');
        const signalCountEl = document.getElementById('signalCount');
        const resultsDashboardEl = document.getElementById('resultsDashboard');
        const exportSignalsBtn = document.getElementById('exportSignalsBtn');
        const resultsSummaryEl = document.getElementById('resultsSummary');
        const resultsTableEl = document.getElementById('resultsTable');
        const clearResultsBtn = document.getElementById('clearResultsBtn');
        const resultTickDurationEl = document.getElementById('resultTickDuration');
        const advancedAnalysisEl = document.getElementById('advancedAnalysis');
        const analysisToggleBtn = document.getElementById('analysisToggleBtn');
        const askHoriDashboardEl = document.getElementById('askHoriDashboard');
        const askHoriBtn = document.getElementById('askHoriBtn');
        const askHoriStateEl = document.getElementById('askHoriState');
        const askHoriSignalEl = document.getElementById('askHoriSignal');
        const askHoriSummaryEl = document.getElementById('askHoriSummary');
        const askHoriReasoningEl = document.getElementById('askHoriReasoning');
        const askHoriWindowsEl = document.getElementById('askHoriWindows');
        const askHoriResultsDashboardEl = document.getElementById('askHoriResultsDashboard');
        const askHoriResultsBtn = document.getElementById('askHoriResultsBtn');
        const askHoriResultsSummaryEl = document.getElementById('askHoriResultsSummary');
        const askHoriStrengthBreakdownEl = document.getElementById('askHoriStrengthBreakdown');
        const askHoriResultsTableEl = document.getElementById('askHoriResultsTable');
        const clearAskHoriResultsBtn = document.getElementById('clearAskHoriResultsBtn');
        const exportAskHoriResultsBtn = document.getElementById('exportAskHoriResultsBtn');
        const inMathDashboardEl = document.getElementById('inMathDashboard');
        const inMathBtn = document.getElementById('inMathBtn');
        const inMathStateEl = document.getElementById('inMathState');
        const inMathSignalEl = document.getElementById('inMathSignal');
        const inMathSummaryEl = document.getElementById('inMathSummary');
        const inMathReasoningEl = document.getElementById('inMathReasoning');
        const inMathWindowsEl = document.getElementById('inMathWindows');
        const inMathResultsDashboardEl = document.getElementById('inMathResultsDashboard');
        const inMathResultsBtn = document.getElementById('inMathResultsBtn');
        const inMathResultsSummaryEl = document.getElementById('inMathResultsSummary');
        const inMathResultsTableEl = document.getElementById('inMathResultsTable');
        const clearInMathResultsBtn = document.getElementById('clearInMathResultsBtn');
        const exportInMathResultsBtn = document.getElementById('exportInMathResultsBtn');

        // ================================================================
        //  TRANSLATIONS
        // ================================================================
        const translations = {
            sw: {
                connecting: "Inaunganisha…",
                connected: "Imeunganishwa",
                disconnected: "Imekatika",
                current_price: "Bei ya Sasa",
                window_label: "Dirisha",
                avg_digit: "Wastani",
                avg_up: "Wastani Juu",
                avg_down: "Wastani Chini",
                theme_label: "Muonekano",
                theme_sub: "Mwanga / Giza",
                lang_label: "Lugha",
                lang_sub: "Kiswahili / English",
                over_title: "Juu",
                under_title: "Chini"
            },
            en: {
                connecting: "Connecting…",
                connected: "Connected",
                disconnected: "Disconnected",
                current_price: "Current Price",
                window_label: "Window",
                avg_digit: "Avg",
                avg_up: "Avg Up",
                avg_down: "Avg Down",
                theme_label: "Theme",
                theme_sub: "Light / Dark",
                lang_label: "Language",
                lang_sub: "Swahili / English",
                over_title: "Over",
                under_title: "Under"
            }
        };

        // ================================================================
        //  QUOTES (for typewriter)
        // ================================================================
        const quotes = {
            sw: [
                "💡 Nidhamu na utulivu ndio siri ya mafanikio.",
                "📈 Usiikabili soko, fuata mwelekeo wake.",
                "🛡️ Dhibiti hatari kwanza, faida itafuata.",
                "🧠 Trading ni mchezo wa takwimu na hisia.",
                "🎯 Mpango thabiti kabla ya kuingia ni ngao yako.",
                "⏳ Subira katika kutafuta signal huleta ushindi.",
                "🧘‍♂️ Hofu na tamaa ni maadui wa mfaulishaji.",
                "⚖️ Usiriski fedha usiyoweza kupoteza.",
                "📚 Kila loss ni somo la thamani.",
                "🔥 Kaa kwenye mpango wako bila kuyumba.",
                "🏆 Mfumo mzuri huanzia kwenye ulinzi wa mtaji.",
                "💎 Mafanikio ni mbio za masafa marefu.",
                "⚡ Soko halina huruma, linaheshimu nidhamu.",
                "📊 Changanua kabla ya kufanya maamuzi.",
                "🚦 Kuwa na sehemu ya kuingia na kutoka wazi.",
                "🥇 Fanya kazi kwa umakini sio mihemko.",
                "🌊 Acha soko lije kwako, usilikimbilie.",
                "🔑 Mpango mzuri ni utekelezaji wake.",
                "🛑 Kata hasara mapema ili kuendelea.",
                "👑 Uvumilivu ndio tofauti ya mshindi.",
                "✨ Kila tick ina ujumbe; imarisha umakini.",
                "🚀 Kubali hasara ndogo kwa ushindi mkubwa.",
                "🧩 Soko linajirudia, jifunze ruwaza zake.",
                "💡 Usiruhusu hasara moja ikuvunje.",
                "⚓ Mtaji wako ndio zana yako; ulinde.",
                "📏 Pima Risk/Reward kabla ya kila trade.",
                "🧠 Hekima ni kujua wakati wa kusubiri.",
                "🏁 Maamuzi mepesi huleta matokeo duni.",
                "🌟 Kuwa na nidhamu hata soko linapokwenda.",
                "🔍 Angalia takwimu kabla ya kuingia.",
                "📊 Mwenendo wa soko ni rafiki yako.",
                "💪 Hakuna trade inayofanana.",
                "⚙️ Tumia mikakati iliyothibitishwa.",
                "🛑 Acha hisia pembeni unapoangalia chati.",
                "🏆 Ushindi thabiti unahitaji sheria zako.",
                "💼 Boresha ubongo wako kwanza.",
                "📉 Kila poromoko ni fursa.",
                "📈 Kila upandaji unahitaji uthibitisho.",
                "🕯️ Vinara vya bei vinasimulia hadithi.",
                "⏱️ Muda kwenye uchambuzi ni faida.",
                "🎯 Weka malengo halisi na yanayofikika.",
                "🛡️ Udhibiti wa hatari ni roho ya trading.",
                "🌊 Ogelea na wimbi la soko kwa umakini.",
                "💡 Fikiri kwa asilimia na uwiano.",
                "🔮 Soko halina uhakika 100%; hesabu.",
                "🎓 Jifunze kila siku; soko linabadilika.",
                "🔑 Kujitawala ni ngazi ya kwanza.",
                "🚀 Furahia safari ya kujenga ujuzi.",
                "⚖️ Usiruhusu ushindi wa mara moja ukukiburishe.",
                "🛡️ Kinga mtaji, soko litakuzawadia.",
                "🌟 Uvumilivu katika trading ni dhahabu."
            ],
            en: [
                "💡 Discipline and patience are the keys to success.",
                "📈 Do not fight the market; follow the trend.",
                "🛡️ Protect your capital first, profits will follow.",
                "🧠 Trading is a game of probability and psychology.",
                "🎯 A well-defined strategy is your best defense.",
                "⏳ Patience in waiting for the setup brings wins.",
                "🧘‍♂️ Emotion is the biggest enemy of a trader.",
                "⚖️ Never risk money you cannot afford to lose.",
                "📚 Learn from every loss; every trade teaches.",
                "🔥 Stick to your execution rules.",
                "🏆 A powerful strategy prioritizes risk control.",
                "💎 Trading success is a marathon, not a sprint.",
                "⚡ The market respects consistency.",
                "📊 Analyze thoroughly before committing.",
                "🚦 Have clear entry, exit, and risk criteria.",
                "🥇 Master psychology before mastering charts.",
                "🌊 Let high-probability setups come to you.",
                "🔑 The value lies in consistent execution.",
                "🛑 Cut losses early, let winners run.",
                "👑 Patience separates winners from gamblers.",
                "✨ Every tick tells a story; stay focused.",
                "🚀 Accept small losses as cost of business.",
                "🧩 History repeats in market patterns.",
                "💡 Never let one bad trade break you.",
                "⚓ Capital preservation is job one.",
                "📏 Always measure Risk/Reward before entry.",
                "🧠 Knowing when NOT to trade is crucial.",
                "🏁 Impulse decisions yield poor results.",
                "🌟 Maintain discipline when the market tests you.",
                "🔍 Look for statistical confluence.",
                "📊 The trend is your most reliable ally.",
                "💪 Treat every setup as an independent outcome.",
                "⚙️ Rely on statistical edges, not intuition.",
                "🛑 Leave your ego at the door.",
                "🏆 Consistent execution beats chaotic brilliance.",
                "💼 Train your mind to handle uncertainty.",
                "📉 Volatility offers opportunities.",
                "📈 Confirm breakouts with price action.",
                "🕯️ Charts reveal the balance of power.",
                "⏱️ Preparation pays rich dividends.",
                "🎯 Set realistic, objective goals.",
                "🛡️ Risk management is the heart of trading.",
                "🌊 Flow with market direction.",
                "💡 Think in probabilities, not certainties.",
                "🔮 Certainty doesn't exist; focus on edge.",
                "🎓 Continuous learning is mandatory.",
                "🔑 Self-control precedes account control.",
                "🚀 Focus on the process, outcomes follow.",
                "⚖️ Never let a winning streak make you overconfident.",
                "🛡️ Protect downside, upside takes care of itself.",
                "🌟 Patience in waiting for the edge is gold."
            ]
        };

        // ================================================================
        //  TYPEWRITER
        // ================================================================
        let qi = 0,
            ci = 0,
            deleting = false;
        const typedEl = document.getElementById('typedQuote');

        function typewriter() {
            const list = quotes[currentLang] || quotes['sw'];
            const full = list[qi % list.length];

            if (!deleting) {
                typedEl.textContent = full.substring(0, ci + 1);
                ci++;
                if (ci === full.length) {
                    deleting = true;
                    setTimeout(typewriter, 10000);
                    return;
                }
                setTimeout(typewriter, 40);
            } else {
                typedEl.textContent = full.substring(0, ci - 1);
                ci--;
                if (ci === 0) {
                    deleting = false;
                    qi++;
                    setTimeout(typewriter, 350);
                    return;
                }
                setTimeout(typewriter, 20);
            }
        }

        // ================================================================
        //  LANGUAGE / THEME
        // ================================================================
        function applyLanguage(lang) {
            currentLang = lang;
            document.getElementById('langBtn').textContent = lang === 'sw' ? '🇹🇿 Kiswahili' : '🇬🇧 English';
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const key = el.getAttribute('data-i18n');
                if (translations[lang][key]) {
                    el.textContent = translations[lang][key];
                }
            });
            // update status text
            if (isConnected) {
                statusText.textContent = translations[lang].connected;
            } else {
                statusText.textContent = translations[lang].connecting;
            }
            // re-draw labels on bars
            renderBars();
            updateStatsSummary();
        }

        function toggleLanguage() {
            const next = currentLang === 'sw' ? 'en' : 'sw';
            localStorage.setItem('dashboard_lang', next);
            applyLanguage(next);
            // reset typewriter
            ci = 0;
            deleting = false;
        }

        function initLanguage() {
            const saved = localStorage.getItem('dashboard_lang') || 'sw';
            applyLanguage(saved);
        }

        function toggleTheme() {
            const html = document.documentElement;
            const cur = html.getAttribute('data-theme') || 'dark';
            const next = cur === 'dark' ? 'light' : 'dark';
            html.setAttribute('data-theme', next);
            localStorage.setItem('dashboard_theme', next);
            document.getElementById('themeBtn').textContent = next === 'dark' ? '🌙 Dark' : '☀️ Light';
        }

        function initTheme() {
            const saved = localStorage.getItem('dashboard_theme') || 'dark';
            document.documentElement.setAttribute('data-theme', saved);
            document.getElementById('themeBtn').textContent = saved === 'dark' ? '🌙 Dark' : '☀️ Light';
        }

        // ================================================================
        //  VIEW SWITCH
        // ================================================================
        function switchView(id, btn) {
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            document.getElementById(id).classList.add('active');
            if (btn) btn.classList.add('active');
        }

        function loadSignalRecords() {
            try {
                const stored = JSON.parse(localStorage.getItem('digit_signal_records') || '[]');
                signalRecords = Array.isArray(stored) ? stored.slice(-MAX_SIGNAL_RECORDS) : [];
            } catch (_) {
                signalRecords = [];
            }
            signalCountEl.textContent = `${signalRecords.length} records`;
            updateResultsPanel();
        }

        function saveSignalRecord(record) {
            signalRecords.push(record);
            // FIFO: keep only the latest settled results for a compact live dashboard.
            if (signalRecords.length > MAX_SIGNAL_RECORDS) {
                signalRecords = signalRecords.slice(-MAX_SIGNAL_RECORDS);
            }
            try {
                localStorage.setItem('digit_signal_records', JSON.stringify(signalRecords));
            } catch (_) {
                // Keep the live dashboard running if browser storage is unavailable.
            }
            signalCountEl.textContent = `${signalRecords.length} records`;
            updateResultsPanel();
        }

        function updateResultsPanel() {
            const wins = signalRecords.filter(record => record.outcome === 'WIN').length;
            const losses = signalRecords.filter(record => record.outcome === 'LOSS').length;
            const settled = wins + losses;
            const winRate = settled ? (wins / settled) * 100 : 0;
            const recent = signalRecords.slice().reverse();

            resultsSummaryEl.innerHTML = `
                <div class="result-stat"><small>Wins</small><strong>${wins}</strong></div>
                <div class="result-stat"><small>Losses</small><strong>${losses}</strong></div>
                <div class="result-stat"><small>Win rate</small><strong>${winRate.toFixed(1)}%</strong></div>
                <div class="result-stat"><small>Pending</small><strong>${pendingSignal ? `${pendingSignal.ticksElapsed}/${pendingSignal.duration}` : '0'}</strong></div>
            `;

            const rows = recent.map(record => {
                const outcomeClass = record.outcome.toLowerCase();
                return `<tr>
                    <td>${record.timestamp.replace('T', ' ').slice(0, 19)}</td>
                    <td>${record.signalDigit}</td>
                    <td>${record.nextDigit}</td>
                    <td>${record.probability}%</td>
                    <td>${record.confidence}</td>
                    <td>${record.duration || 1}</td>
                    <td class="${outcomeClass}">${record.outcome}</td>
                </tr>`;
            }).join('');
            resultsTableEl.innerHTML = `<thead><tr><th>Time</th><th>Signal</th><th>Next</th><th>Prob.</th><th>Conf.</th><th>Ticks</th><th>Result</th></tr></thead><tbody>${rows || '<tr><td colspan="7">No settled signals yet</td></tr>'}</tbody>`;
        }

        function loadAskHoriResults() {
            try {
                const stored = JSON.parse(localStorage.getItem('ask_hori_signal_records') || '[]');
                askHoriRecords = Array.isArray(stored) ? stored.slice(-MAX_SIGNAL_RECORDS) : [];
            } catch (_) {
                askHoriRecords = [];
            }
            updateAskHoriResultsPanel();
        }

        function saveAskHoriResult(record) {
            askHoriRecords.push(record);
            askHoriRecords = askHoriRecords.slice(-MAX_SIGNAL_RECORDS);
            try {
                localStorage.setItem('ask_hori_signal_records', JSON.stringify(askHoriRecords));
            } catch (_) {
                // Keep the in-memory results available if storage is unavailable.
            }
            updateAskHoriResultsPanel();
        }

        function updateAskHoriResultsPanel() {
            const wins = askHoriRecords.filter(record => record.outcome === 'WIN').length;
            const losses = askHoriRecords.filter(record => record.outcome === 'LOSS').length;
            const settled = wins + losses;
            const winRate = settled ? (wins / settled) * 100 : 0;
            const recent = askHoriRecords.slice().reverse();

            askHoriResultsSummaryEl.innerHTML = `
                <div class="result-stat"><small>Wins</small><strong>${wins}</strong></div>
                <div class="result-stat"><small>Losses</small><strong>${losses}</strong></div>
                <div class="result-stat"><small>Win rate</small><strong>${winRate.toFixed(1)}%</strong></div>
                <div class="result-stat"><small>Pending</small><strong>${pendingAskHoriSignal ? `${pendingAskHoriSignal.ticksElapsed}/${pendingAskHoriSignal.duration}` : '0'}</strong></div>
            `;

            askHoriStrengthBreakdownEl.innerHTML = ['STRONG', 'MODERATE', 'WEAK'].map(strength => {
                const group = askHoriRecords.filter(record => (record.strength || 'UNKNOWN') === strength);
                const groupWins = group.filter(record => record.outcome === 'WIN').length;
                const groupRate = group.length ? (groupWins / group.length) * 100 : 0;
                return `<div class="strength-stat ${strength.toLowerCase()}"><span>${strength}</span><strong>${groupWins}/${group.length} wins · ${groupRate.toFixed(1)}%</strong></div>`;
            }).join('');

            const rows = recent.map(record => `
                <tr>
                    <td>${record.timestamp.replace('T', ' ').slice(0, 19)}</td>
                    <td>${record.signalDigit}</td>
                    <td>${record.nextDigit}</td>
                    <td>${record.probability}%</td>
                    <td>${record.confidence}</td>
                    <td>${record.duration || 1}</td>
                    <td><span class="strength-tag ${(record.strength || 'UNKNOWN').toLowerCase()}">${record.strength || 'UNKNOWN'}</span></td>
                    <td class="${record.outcome.toLowerCase()}">${record.outcome}</td>
                </tr>
            `).join('');
            askHoriResultsTableEl.innerHTML = `<thead><tr><th>Time</th><th>Signal</th><th>Next</th><th>Prob.</th><th>Conf.</th><th>Ticks</th><th>Strength</th><th>Result</th></tr></thead><tbody>${rows || '<tr><td colspan="8">No Ask Hori results yet</td></tr>'}</tbody>`;
        }

        function settlePendingAskHoriSignal(nextPrice) {
            if (!pendingAskHoriSignal) return;

            pendingAskHoriSignal.ticksElapsed += 1;
            if (pendingAskHoriSignal.ticksElapsed < pendingAskHoriSignal.duration) {
                updateAskHoriResultsPanel();
                return;
            }

            const nextPriceText = formatPriceText(nextPrice);
            const nextDigit = Number(getLastDigitFromPriceText(nextPriceText));
            // Ask Hori wins when the next digit differs from the signal digit.
            const outcome = nextDigit !== pendingAskHoriSignal.signalDigit ? 'WIN' : 'LOSS';
            saveAskHoriResult({
                timestamp: new Date().toISOString(),
                sourceDigit: pendingAskHoriSignal.sourceDigit,
                signalDigit: pendingAskHoriSignal.signalDigit,
                probability: Number((pendingAskHoriSignal.probability * 100).toFixed(2)),
                confidence: pendingAskHoriSignal.confidence,
                regime: pendingAskHoriSignal.regime,
                signalPrice: pendingAskHoriSignal.signalPrice,
                nextPrice: nextPriceText,
                nextDigit,
                duration: pendingAskHoriSignal.duration,
                strength: pendingAskHoriSignal.strength,
                outcome
            });
            pendingAskHoriSignal = null;
            updateAskHoriResultsPanel();
        }

        function exportAskHoriResultsCsv() {
            const columns = ['timestamp', 'sourceDigit', 'signalDigit', 'probability', 'confidence', 'regime', 'signalPrice', 'nextPrice', 'nextDigit', 'duration', 'strength', 'outcome'];
            const escapeCsv = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
            const rows = [columns.join(',')];
            askHoriRecords.forEach(record => rows.push(columns.map(column => escapeCsv(record[column])).join(',')));
            const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'ask-hori-results.csv';
            link.click();
            URL.revokeObjectURL(link.href);
        }

        function clearAskHoriResults() {
            if (!askHoriRecords.length && !pendingAskHoriSignal) return;
            if (!window.confirm('Clear all Ask Hori results?')) return;
            askHoriRecords = [];
            pendingAskHoriSignal = null;
            try {
                localStorage.removeItem('ask_hori_signal_records');
            } catch (_) {
                // The in-memory list is still cleared when storage is unavailable.
            }
            updateAskHoriResultsPanel();
        }

        function loadInMathResults() {
            try {
                const stored = JSON.parse(localStorage.getItem('in_math_signal_records') || '[]');
                inMathRecords = Array.isArray(stored) ? stored.slice(-MAX_SIGNAL_RECORDS) : [];
            } catch (_) {
                inMathRecords = [];
            }
            updateInMathResultsPanel();
        }

        function saveInMathResult(record) {
            inMathRecords.push(record);
            inMathRecords = inMathRecords.slice(-MAX_SIGNAL_RECORDS);
            try {
                localStorage.setItem('in_math_signal_records', JSON.stringify(inMathRecords));
            } catch (_) {
                // Keep the in-memory result available if storage is unavailable.
            }
            updateInMathResultsPanel();
        }

        function updateInMathResultsPanel() {
            const wins = inMathRecords.filter(record => record.outcome === 'WIN').length;
            const losses = inMathRecords.filter(record => record.outcome === 'LOSS').length;
            const settled = wins + losses;
            const winRate = settled ? (wins / settled) * 100 : 0;
            const recent = inMathRecords.slice().reverse();
            inMathResultsSummaryEl.innerHTML = `
                <div class="result-stat"><small>Wins</small><strong>${wins}</strong></div>
                <div class="result-stat"><small>Losses</small><strong>${losses}</strong></div>
                <div class="result-stat"><small>Win rate</small><strong>${winRate.toFixed(1)}%</strong></div>
                <div class="result-stat"><small>Pending</small><strong>${pendingInMathSignal ? `${pendingInMathSignal.ticksElapsed}/${pendingInMathSignal.duration}` : '0'}</strong></div>
            `;
            const rows = recent.map(record => `
                <tr>
                    <td>${record.timestamp.replace('T', ' ').slice(0, 19)}</td>
                    <td>${record.signalDigit}</td>
                    <td>${record.nextDigit}</td>
                    <td>${record.probability}%</td>
                    <td>${record.edge}%</td>
                    <td>${record.strength}</td>
                    <td>${record.duration || 1}</td>
                    <td class="${record.outcome.toLowerCase()}">${record.outcome}</td>
                </tr>
            `).join('');
            inMathResultsTableEl.innerHTML = `<thead><tr><th>Time</th><th>Avoid</th><th>Next</th><th>Differ</th><th>Edge</th><th>Strength</th><th>Ticks</th><th>Result</th></tr></thead><tbody>${rows || '<tr><td colspan="8">No In Math results yet</td></tr>'}</tbody>`;
        }

        function settlePendingInMathSignal(nextPrice) {
            if (!pendingInMathSignal) return;
            pendingInMathSignal.ticksElapsed += 1;
            if (pendingInMathSignal.ticksElapsed < pendingInMathSignal.duration) {
                updateInMathResultsPanel();
                return;
            }

            const nextPriceText = formatPriceText(nextPrice);
            const nextDigit = Number(getLastDigitFromPriceText(nextPriceText));
            // Digit Differ wins when the next digit differs from the avoided digit.
            const outcome = nextDigit !== pendingInMathSignal.signalDigit ? 'WIN' : 'LOSS';
            saveInMathResult({
                timestamp: new Date().toISOString(),
                sourceDigit: pendingInMathSignal.sourceDigit,
                signalDigit: pendingInMathSignal.signalDigit,
                nextDigit,
                probability: Number((pendingInMathSignal.probability * 100).toFixed(2)),
                edge: Number((pendingInMathSignal.edge * 100).toFixed(2)),
                confidence: pendingInMathSignal.confidence,
                strength: pendingInMathSignal.strength,
                regime: pendingInMathSignal.regime,
                signalPrice: pendingInMathSignal.signalPrice,
                nextPrice: nextPriceText,
                duration: pendingInMathSignal.duration,
                outcome
            });
            pendingInMathSignal = null;
            updateInMathResultsPanel();
        }

        function exportInMathResultsCsv() {
            const columns = ['timestamp', 'sourceDigit', 'signalDigit', 'nextDigit', 'probability', 'edge', 'confidence', 'strength', 'regime', 'signalPrice', 'nextPrice', 'duration', 'outcome'];
            const escapeCsv = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
            const rows = [columns.join(',')];
            inMathRecords.forEach(record => rows.push(columns.map(column => escapeCsv(record[column])).join(',')));
            const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'in-math-results.csv';
            link.click();
            URL.revokeObjectURL(link.href);
        }

        function clearInMathResults() {
            if (!inMathRecords.length && !pendingInMathSignal) return;
            if (!window.confirm('Clear all In Math results?')) return;
            inMathRecords = [];
            pendingInMathSignal = null;
            try {
                localStorage.removeItem('in_math_signal_records');
            } catch (_) {
                // The in-memory list is still cleared when storage is unavailable.
            }
            updateInMathResultsPanel();
        }

        function settlePendingSignal(nextPrice) {
            if (!pendingSignal) return;

            pendingSignal.ticksElapsed += 1;
            if (pendingSignal.ticksElapsed < pendingSignal.duration) {
                updateResultsPanel();
                return;
            }

            const nextPriceText = formatPriceText(nextPrice);
            const nextDigit = Number(getLastDigitFromPriceText(nextPriceText));
            // This strategy wins when the next digit differs from the signal digit.
            const outcome = nextDigit !== pendingSignal.signalDigit ? 'WIN' : 'LOSS';
            const record = {
                timestamp: new Date().toISOString(),
                sourceDigit: pendingSignal.sourceDigit,
                signalDigit: pendingSignal.signalDigit,
                probability: Number(pendingSignal.probability.toFixed(6)),
                confidence: pendingSignal.confidence,
                regime: pendingSignal.regime,
                signalPrice: pendingSignal.signalPrice,
                nextPrice: nextPriceText,
                nextDigit,
                duration: pendingSignal.duration,
                outcome
            };
            pendingSignal = null;
            saveSignalRecord(record);
        }

        function exportSignalsCsv() {
            const columns = ['timestamp', 'sourceDigit', 'signalDigit', 'probability', 'confidence', 'regime', 'signalPrice', 'nextPrice', 'nextDigit', 'duration', 'outcome'];
            const escapeCsv = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
            const rows = [columns.join(',')];
            signalRecords.forEach(record => rows.push(columns.map(column => escapeCsv(record[column])).join(',')));
            const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'signals.csv';
            link.click();
            URL.revokeObjectURL(link.href);
        }

        function clearSignalResults() {
            if (!signalRecords.length && !pendingSignal) return;
            if (!window.confirm('Clear all saved signal results?')) return;

            signalRecords = [];
            pendingSignal = null;
            try {
                localStorage.removeItem('digit_signal_records');
            } catch (_) {
                // The in-memory list is still cleared when storage is unavailable.
            }
            signalCountEl.textContent = '0 records';
            updateResultsPanel();
        }

        function initPredictionControls() {
            loadSignalRecords();
            loadAskHoriResults();
            loadInMathResults();
            try {
                const storedDuration = Number(localStorage.getItem(RESULT_DURATION_KEY));
                if ([1, 2, 3, 5, 10, 20].includes(storedDuration)) {
                    resultTickDuration = storedDuration;
                }
            } catch (_) {
                resultTickDuration = 1;
            }
            resultTickDurationEl.value = String(resultTickDuration);
            resultTickDurationEl.onchange = () => {
                const selected = Number(resultTickDurationEl.value);
                resultTickDuration = [1, 2, 3, 5, 10, 20].includes(selected) ? selected : 1;
                resultTickDurationEl.value = String(resultTickDuration);
                try {
                    localStorage.setItem(RESULT_DURATION_KEY, String(resultTickDuration));
                } catch (_) {
                    // Keep the selected duration active for this session.
                }
                updateResultsPanel();
            };
            exportSignalsBtn.onclick = exportSignalsCsv;
            clearResultsBtn.onclick = clearSignalResults;
            exportAskHoriResultsBtn.onclick = exportAskHoriResultsCsv;
            clearAskHoriResultsBtn.onclick = clearAskHoriResults;
            exportInMathResultsBtn.onclick = exportInMathResultsCsv;
            clearInMathResultsBtn.onclick = clearInMathResults;
        }

        function showChart(mode, button) {
            const overCard = document.getElementById('overCard');
            const underCard = document.getElementById('underCard');
            const isChartView = ['both', 'over', 'under'].includes(mode);

            ouContainerEl.style.display = isChartView ? '' : 'none';
            predictionEngineEl.toggleAttribute('hidden', mode !== 'signals');
            advancedAnalysisEl.toggleAttribute('hidden', mode !== 'analysis');
            resultsDashboardEl.toggleAttribute('hidden', mode !== 'results');
            askHoriDashboardEl.toggleAttribute('hidden', mode !== 'ask-hori');
            askHoriResultsDashboardEl.toggleAttribute('hidden', mode !== 'ask-hori-results');
            inMathDashboardEl.toggleAttribute('hidden', mode !== 'in-math');
            inMathResultsDashboardEl.toggleAttribute('hidden', mode !== 'in-math-results');

            overCard.style.display = mode === 'under' || !isChartView ? 'none' : '';
            underCard.style.display = mode === 'over' || !isChartView ? 'none' : '';
            ouContainerEl.classList.toggle('single-chart', mode === 'over' || mode === 'under');

            document.querySelectorAll('.chart-switcher button').forEach(btn => {
                btn.classList.toggle('active', btn === button);
                btn.setAttribute('aria-selected', btn === button ? 'true' : 'false');
            });

            engineToggleBtn.setAttribute('aria-expanded', mode === 'signals' ? 'true' : 'false');
            analysisToggleBtn.setAttribute('aria-expanded', mode === 'analysis' ? 'true' : 'false');
            askHoriBtn.setAttribute('aria-expanded', mode === 'ask-hori' ? 'true' : 'false');
            askHoriResultsBtn.setAttribute('aria-expanded', mode === 'ask-hori-results' ? 'true' : 'false');
            inMathBtn.setAttribute('aria-expanded', mode === 'in-math' ? 'true' : 'false');
            inMathResultsBtn.setAttribute('aria-expanded', mode === 'in-math-results' ? 'true' : 'false');
        }

        function initChartSwitcher() {
            const buttons = document.querySelectorAll('.chart-switcher button');
            buttons.forEach(button => {
                button.onclick = () => showChart(button.dataset.chart, button);
            });
            showChart('both', document.getElementById('showBothBtn'));
        }

        function formatPriceText(raw) {
            // Use a 2dp string so the extracted last digit matches the displayed price.
            return Number(raw).toFixed(2);
        }

        function getLastDigitFromPriceText(priceText) {
            return priceText.split('.')[1].slice(-1);
        }

        // ================================================================
        //  RENDER BARS & GRID
        // ================================================================
        function updateBarGroup(container, probabilities, type) {
            let rows = container.querySelectorAll('.bar-row');

            // Build the DOM once. Later ticks only update styles and text.
            if (rows.length !== LEVELS) {
                let html = '';
                for (let i = 0; i < LEVELS; i++) {
                    html += `
                        <div class="bar-row">
                            <span class="level-label">${i}</span>
                            <div class="bar-track">
                                <div class="bar-fill" style="animation-delay:${i * 0.04}s;"></div>
                                <span class="pct-label" style="--bar-pct:0;">0.0%</span>
                            </div>
                        </div>
                    `;
                }
                container.innerHTML = html;
                rows = container.querySelectorAll('.bar-row');
            }

            rows.forEach((row, index) => {
                const pct = probabilities[index] || 0;
                const fill = row.querySelector('.bar-fill');
                const label = row.querySelector('.pct-label');
                const cls = pct < 15 ? `${type} low` : type;

                fill.className = `bar-fill ${cls}`;
                fill.style.height = `${pct}%`;
                label.className = `pct-label ${type}-text`;
                label.style.setProperty('--bar-pct', pct);
                label.textContent = `${pct.toFixed(1)}%`;
            });
        }

        function renderBars() {
            updateBarGroup(overBarsEl, overProbs, 'over');
            updateBarGroup(underBarsEl, underProbs, 'under');

            if (!overGridEl.children.length) {
                let gridHtml = '';
                for (let i = 0; i < LEVELS; i++) {
                    gridHtml += `<span class="num">${i}</span>`;
                }
                overGridEl.innerHTML = gridHtml;
                underGridEl.innerHTML = gridHtml;
            }

            // ---- averages ----
            avgUpEl.textContent = avgUp.toFixed(4);
            avgDownEl.textContent = avgDown.toFixed(4);
            avgDigitOverEl.textContent = avgDigit.toFixed(2);
            avgDigitUnderEl.textContent = avgDigit.toFixed(2);
        }

        function updateStatsSummary() {
            const labels = currentLang === 'sw'
                ? ['Wastani', 'SD', 'Chi²', 'Uhusiano r1', 'Juu/Chini', 'Jozi/Tofauti']
                : ['Mean', 'SD', 'Chi²', 'Correlation r1', 'High/Low', 'Even/Odd'];

            statsSummaryEl.innerHTML = `
                <span>${labels[0]}: ${avgDigit.toFixed(2)}</span>
                <span>${labels[1]}: ${digitStats.standardDeviation.toFixed(3)}</span>
                <span>${labels[2]}: ${digitStats.chiSquare.toFixed(2)}</span>
                <span>${labels[3]}: ${digitStats.autocorrelation.toFixed(3)}</span>
                <span>${labels[4]}: ${digitStats.highPct.toFixed(1)}% / ${digitStats.lowPct.toFixed(1)}%</span>
                <span>${labels[5]}: ${digitStats.evenPct.toFixed(1)}% / ${digitStats.oddPct.toFixed(1)}%</span>
            `;
        }

        function updateAdvancedAnalysis(calculationPrices, digitSequence) {
            const transitions = Array.from({ length: LEVELS }, () => new Array(LEVELS).fill(0));
            for (let i = 1; i < digitSequence.length; i++) {
                transitions[digitSequence[i - 1]][digitSequence[i]]++;
            }

            const transitionTotal = Math.max(0, digitSequence.length - 1);
            let repeatCount = 0;
            for (let digit = 0; digit < LEVELS; digit++) {
                repeatCount += transitions[digit][digit];
            }

            const currentDigit = digitSequence.length ? digitSequence[digitSequence.length - 1] : null;
            const currentGroup = currentDigit === null ? '-' : (currentDigit >= 5 ? 'High' : 'Low');
            let currentStreak = 0;
            if (digitSequence.length) {
                const currentIsHigh = digitSequence[digitSequence.length - 1] >= 5;
                for (let i = digitSequence.length - 1; i >= 0; i--) {
                    if ((digitSequence[i] >= 5) !== currentIsHigh) break;
                    currentStreak++;
                }
            }

            const deltas = [];
            for (let i = 1; i < calculationPrices.length; i++) {
                deltas.push(calculationPrices[i] - calculationPrices[i - 1]);
            }
            const avgDelta = deltas.length ? deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length : 0;
            const avgAbsDelta = deltas.length
                ? deltas.reduce((sum, delta) => sum + Math.abs(delta), 0) / deltas.length
                : 0;
            const positiveDeltaPct = deltas.length
                ? (deltas.filter(delta => delta > 0).length / deltas.length) * 100
                : 0;
            const evenJumpPct = deltas.length
                ? (deltas.filter(delta => Math.round(Math.abs(delta) * 100) % 2 === 0).length / deltas.length) * 100
                : 0;

            const rollingDigits = digitSequence.slice(-20);
            const rollingMean = rollingDigits.length
                ? rollingDigits.reduce((sum, digit) => sum + digit, 0) / rollingDigits.length
                : 0;
            const rollingVolatility = rollingDigits.length > 1
                ? Math.sqrt(rollingDigits.reduce((sum, digit) => sum + ((digit - rollingMean) ** 2), 0) / (rollingDigits.length - 1))
                : 0;

            advancedStats = {
                currentDigit,
                repeatPct: transitionTotal ? (repeatCount / transitionTotal) * 100 : 0,
                currentStreak,
                currentGroup,
                avgDelta,
                avgAbsDelta,
                positiveDeltaPct,
                evenJumpPct,
                rollingVolatility,
                transitions
            };

            const headerCells = Array.from({ length: LEVELS }, (_, digit) => `<th scope="col">${digit}</th>`).join('');
            let matrixRows = `<thead><tr><th scope="col">From \\ To</th>${headerCells}</tr></thead><tbody>`;
            for (let from = 0; from < LEVELS; from++) {
                const rowTotal = transitions[from].reduce((sum, count) => sum + count, 0);
                const activeClass = from === currentDigit ? ' class="matrix-active"' : '';
                matrixRows += `<tr${activeClass}><th scope="row">${from}</th>`;
                for (let to = 0; to < LEVELS; to++) {
                    const probability = rowTotal ? (transitions[from][to] / rowTotal) * 100 : 0;
                    const diagonalClass = from === to ? ' matrix-diagonal' : '';
                    matrixRows += `<td class="${diagonalClass}" title="${transitions[from][to]} transitions">${probability.toFixed(1)}%</td>`;
                }
                matrixRows += '</tr>';
            }
            transitionMatrixEl.innerHTML = `${matrixRows}</tbody>`;
            matrixCurrentEl.textContent = currentDigit === null ? 'Current digit: -' : `Current digit: ${currentDigit}`;
            advancedMetricsEl.innerHTML = `
                <div class="metric"><small>Repeat P(Xt = Xt-1)</small><strong>${advancedStats.repeatPct.toFixed(1)}%</strong></div>
                <div class="metric"><small>Current ${advancedStats.currentGroup} streak</small><strong>${advancedStats.currentStreak} ticks</strong></div>
                <div class="metric"><small>Avg delta / abs delta</small><strong>${advancedStats.avgDelta.toFixed(4)} / ${advancedStats.avgAbsDelta.toFixed(4)}</strong></div>
                <div class="metric"><small>Positive delta</small><strong>${advancedStats.positiveDeltaPct.toFixed(1)}%</strong></div>
                <div class="metric"><small>Even jump</small><strong>${advancedStats.evenJumpPct.toFixed(1)}%</strong></div>
                <div class="metric"><small>Rolling SD (last 20)</small><strong>${advancedStats.rollingVolatility.toFixed(3)}</strong></div>
            `;
        }

        function normalizeProbability(values) {
            const total = values.reduce((sum, value) => sum + value, 0);
            return total > 0 ? values.map(value => value / total) : new Array(LEVELS).fill(1 / LEVELS);
        }

        function bayesianFrequency(sequence, alpha = 1) {
            const counts = new Array(LEVELS).fill(0);
            sequence.forEach(digit => counts[digit]++);
            return normalizeProbability(counts.map(count => count + alpha));
        }

        function markovPrediction(sequence, requestedOrder, minimumSupport) {
            const maxOrder = Math.min(requestedOrder, sequence.length - 1);
            for (let order = maxOrder; order >= 1; order--) {
                const state = sequence.slice(-order).join(',');
                const counts = new Array(LEVELS).fill(0);
                let rowTotal = 0;
                for (let i = order; i < sequence.length; i++) {
                    if (sequence.slice(i - order, i).join(',') === state) {
                        counts[sequence[i]]++;
                        rowTotal++;
                    }
                }
                if (rowTotal >= minimumSupport) {
                    return normalizeProbability(counts.map(count => count + 1));
                }
            }
            return bayesianFrequency(sequence);
        }

        function exponentiallyWeightedProbability(sequence, lambda = 0.08) {
            const weighted = new Array(LEVELS).fill(0);
            sequence.forEach((digit, index) => {
                const age = sequence.length - 1 - index;
                weighted[digit] += Math.exp(-lambda * age);
            });
            return normalizeProbability(weighted.map(value => value + 0.1));
        }

        function jsDivergence(first, second) {
            const midpoint = first.map((value, index) => (value + second[index]) / 2);
            const kl = (source, target) => source.reduce((sum, value, index) => {
                return sum + (value > 0 ? value * Math.log(value / target[index]) : 0);
            }, 0);
            return (kl(first, midpoint) + kl(second, midpoint)) / 2;
        }

        function ensemblePrediction(sequence) {
            const baseline = bayesianFrequency(sequence);
            const markov1 = markovPrediction(sequence, 1, 8);
            const markov2 = markovPrediction(sequence, 2, 4);
            const markov3 = markovPrediction(sequence, 3, 2);
            const rolling = bayesianFrequency(sequence.slice(-100));
            const exponentiallyWeighted = exponentiallyWeightedProbability(sequence);
            const recentDivergence = jsDivergence(rolling, baseline);
            const changingRegime = recentDivergence > 0.035;
            const weights = changingRegime
                ? [0.10, 0.16, 0.16, 0.10, 0.28, 0.20]
                : [0.28, 0.20, 0.14, 0.08, 0.16, 0.14];
            const models = [baseline, markov1, markov2, markov3, rolling, exponentiallyWeighted];
            const ensemble = normalizeProbability(new Array(LEVELS).fill(0).map((_, digit) => {
                return models.reduce((sum, model, index) => sum + (model[digit] * weights[index]), 0);
            }));
            const dispersion = models.reduce((sum, model) => {
                return sum + model.reduce((inner, value, digit) => inner + Math.abs(value - ensemble[digit]), 0) / LEVELS;
            }, 0) / models.length;

            return {
                ensemble,
                models,
                modelNames: ['Frequency', 'Markov-1', 'Markov-2', 'Markov-3', 'Rolling-100', 'EW'],
                regime: changingRegime ? 'CHANGING' : 'STABLE',
                divergence: recentDivergence,
                agreement: Math.max(0, Math.min(100, (1 - (dispersion * 12)) * 100)),
                entropy: ensemble.reduce((sum, value) => sum + (value > 0 ? -value * Math.log(value) : 0), 0) / Math.log(LEVELS)
            };
        }

        function dynamicMarkovPrediction(sequence) {
            const windows = [
                { size: 1000, weight: 0.10 },
                { size: 500, weight: 0.15 },
                { size: 250, weight: 0.20 },
                { size: 100, weight: 0.25 },
                { size: 50, weight: 0.20 },
                { size: 20, weight: 0.10 }
            ];
            const combined = new Array(LEVELS).fill(0);
            const available = [];
            let weightTotal = 0;

            windows.forEach(({ size, weight }) => {
                const sample = sequence.slice(-Math.min(size, sequence.length));
                if (sample.length < 2) return;
                const probabilities = markovPrediction(sample, 1, Math.min(8, sample.length - 1));
                probabilities.forEach((probability, digit) => {
                    combined[digit] += probability * weight;
                });
                available.push({ size: sample.length, probabilities });
                weightTotal += weight;
            });

            return {
                probabilities: normalizeProbability(weightTotal ? combined.map(value => value / weightTotal) : combined),
                windows: available
            };
        }

        function inMathWalkForward(sequence, targetDigit, maxTests = 25) {
            const firstTest = Math.max(100, sequence.length - maxTests);
            if (sequence.length <= firstTest) return null;

            let differWins = 0;
            let brier = 0;
            let logLoss = 0;
            let calibrationError = 0;
            let tests = 0;
            for (let index = firstTest; index < sequence.length; index++) {
                const prediction = ensemblePrediction(sequence.slice(0, index));
                const differProbability = 1 - prediction.ensemble[targetDigit];
                const actualDiffer = sequence[index] !== targetDigit ? 1 : 0;
                if (actualDiffer) differWins++;
                brier += (differProbability - actualDiffer) ** 2;
                calibrationError += Math.abs(differProbability - actualDiffer);
                logLoss -= Math.log(Math.max(actualDiffer ? differProbability : 1 - differProbability, 1e-6));
                tests++;
            }
            return {
                observedDiffer: differWins / tests,
                calibrationError: calibrationError / tests,
                brier: brier / tests,
                logLoss: logLoss / tests,
                tests
            };
        }

        function updateInMathDashboard(digitSequence) {
            if (!digitSequence.length) {
                inMathStateEl.textContent = 'WAITING FOR DATA';
                inMathSignalEl.textContent = 'NO SIGNAL';
                inMathSummaryEl.innerHTML = '';
                inMathReasoningEl.innerHTML = '<p>Waiting for tick history.</p>';
                inMathWindowsEl.innerHTML = '';
                return;
            }

            const result = ensemblePrediction(digitSequence);
            const dynamic = dynamicMarkovPrediction(digitSequence);
            const target = result.ensemble.reduce((lowestDigit, probability, digit) => (
                probability < result.ensemble[lowestDigit] ? digit : lowestDigit
            ), 0);
            const nextProbability = result.ensemble[target];
            const differProbability = 1 - nextProbability;
            const baselineDiffer = 0.90;
            const dynamicDiffer = 1 - dynamic.probabilities[target];
            const edge = dynamicDiffer - baselineDiffer;
            const lift = dynamicDiffer / baselineDiffer;
            const markov1 = 1 - result.models[1][target];
            const markov2 = 1 - result.models[2][target];
            const rolling = 1 - result.models[4][target];
            const exponential = 1 - result.models[5][target];
            const stability = Math.max(0, Math.min(100, (1 - (result.divergence / 0.12)) * 100));
            const validation = inMathWalkForward(digitSequence, target);
            const observedDiffer = validation ? validation.observedDiffer : 0;
            const walkForwardEdge = validation ? observedDiffer - baselineDiffer : 0;
            const calibrationGood = Boolean(validation && validation.calibrationError <= 0.15);
            const modelAgreementHigh = result.agreement >= 70;
            const confidence = Math.round(
                (result.agreement * 0.35) +
                (stability * 0.25) +
                ((1 - result.entropy) * 100 * 0.20) +
                (Math.min(100, Math.max(0, edge * 100)) * 0.20)
            );
            const hasSignal = digitSequence.length >= 100 &&
                edge > 0 &&
                walkForwardEdge > 0 &&
                calibrationGood &&
                modelAgreementHigh &&
                stability >= 45;
            const strength = confidence >= 75 ? 'STRONG' : confidence >= 60 ? 'MODERATE' : 'WEAK';

            if (hasSignal && !pendingInMathSignal) {
                pendingInMathSignal = {
                    sourceDigit: digitSequence[digitSequence.length - 1],
                    signalDigit: target,
                    probability: differProbability,
                    edge,
                    confidence,
                    strength,
                    regime: result.regime,
                    signalPrice: formatPriceText(prices[prices.length - 1]),
                    duration: resultTickDuration,
                    ticksElapsed: 0
                };
            } else if (!hasSignal && !pendingInMathSignal) {
                pendingInMathSignal = null;
            }

            inMathStateEl.textContent = result.regime;
            inMathSignalEl.textContent = hasSignal
                ? `DIFFER ${target} | ${strength}`
                : `NO_SIGNAL | REASON=${digitSequence.length < 100 ? 'INSUFFICIENT_SAMPLE' : !validation ? 'NEED_WALK_FORWARD' : walkForwardEdge <= 0 ? 'WALK_FORWARD_EDGE_NOT_POSITIVE' : !calibrationGood ? 'CALIBRATION_NOT_GOOD' : !modelAgreementHigh ? 'MODEL_AGREEMENT_NOT_HIGH' : 'GATE_NOT_PASSED'}`;
            inMathSignalEl.classList.toggle('is-signal', hasSignal);
            inMathSummaryEl.innerHTML = `
                <div class="ask-hori-stat"><small>Current digit</small><strong>${digitSequence[digitSequence.length - 1]}</strong></div>
                <div class="ask-hori-stat"><small>Target to avoid</small><strong>${target}</strong></div>
                <div class="ask-hori-stat"><small>P(Differ ${target})</small><strong>${(differProbability * 100).toFixed(2)}%</strong></div>
                <div class="ask-hori-stat"><small>Baseline Differ</small><strong>90.00%</strong></div>
                <div class="ask-hori-stat"><small>Edge</small><strong>${edge >= 0 ? '+' : ''}${(edge * 100).toFixed(2)} pp</strong></div>
                <div class="ask-hori-stat"><small>Confidence</small><strong>${confidence}/100</strong></div>
            `;
            inMathReasoningEl.innerHTML = `
                <div><span>Markov-1 Differ</span><strong>${(markov1 * 100).toFixed(2)}%</strong></div>
                <div><span>Markov-2 Differ</span><strong>${(markov2 * 100).toFixed(2)}%</strong></div>
                <div><span>Dynamic Differ</span><strong>${(dynamicDiffer * 100).toFixed(2)}%</strong></div>
                <div><span>Rolling / EW</span><strong>${(rolling * 100).toFixed(2)}% / ${(exponential * 100).toFixed(2)}%</strong></div>
                <div><span>Lift vs 90% baseline</span><strong>${lift.toFixed(4)}x</strong></div>
                <div><span>Agreement / entropy</span><strong>${result.agreement.toFixed(1)}% / ${result.entropy.toFixed(3)}</strong></div>
                <div><span>Walk-forward Edge</span><strong>${validation ? `${walkForwardEdge >= 0 ? '+' : ''}${(walkForwardEdge * 100).toFixed(2)} pp` : 'Need 100+ ticks'}</strong></div>
                <div><span>Calibration / agreement gate</span><strong>${calibrationGood ? 'GOOD' : 'NOT GOOD'} / ${modelAgreementHigh ? 'HIGH' : 'NOT HIGH'}</strong></div>
            `;
            inMathWindowsEl.innerHTML = `
                <div class="ask-hori-window-row ask-hori-window-head"><span>Window</span><span>Differ ${target}</span></div>
                ${dynamic.windows.map(window => `
                    <div class="ask-hori-window-row"><span>${window.size} ticks</span><strong>${((1 - window.probabilities[target]) * 100).toFixed(2)}%</strong></div>
                `).join('')}
            `;
            updateInMathResultsPanel();
        }

        function updateAskHoriDashboard(digitSequence) {
            if (!digitSequence.length) {
                askHoriStateEl.textContent = 'WAITING FOR DATA';
                askHoriSignalEl.textContent = 'NO SIGNAL';
                askHoriSummaryEl.innerHTML = '';
                askHoriReasoningEl.innerHTML = '<p>Waiting for tick history.</p>';
                askHoriWindowsEl.innerHTML = '';
                return;
            }

            const result = ensemblePrediction(digitSequence);
            const dynamic = dynamicMarkovPrediction(digitSequence);
            const ranked = result.ensemble.map((probability, digit) => ({ probability, digit }))
                .sort((first, second) => second.probability - first.probability);
            const top = ranked[0];
            const baseline = result.models[0][top.digit];
            const markov1 = result.models[1][top.digit];
            const markov2 = result.models[2][top.digit];
            const markov3 = result.models[3][top.digit];
            const dynamicProbability = dynamic.probabilities[top.digit];
            const lift = baseline > 0 ? dynamicProbability / baseline : 0;
            const recent = bayesianFrequency(digitSequence.slice(-50));
            const older = bayesianFrequency(digitSequence.slice(-250, -50));
            const momentum = (recent[top.digit] - older[top.digit]) * 100;
            const stability = Math.max(0, Math.min(100, (1 - (result.divergence / 0.12)) * 100));
            const confidence = Math.round(
                (result.agreement * 0.35) +
                (stability * 0.25) +
                ((1 - result.entropy) * 100 * 0.20) +
                (Math.min(100, Math.max(0, (lift - 1) * 100)) * 0.20)
            );
            const hasSignal = digitSequence.length >= 100 &&
                dynamicProbability > baseline &&
                lift >= 1.15 &&
                markov2 >= baseline &&
                result.agreement >= 58 &&
                stability >= 45;
            const strength = confidence >= 75 ? 'STRONG' : confidence >= 60 ? 'MODERATE' : 'WEAK';
            const state = hasSignal ? `${strength} SIGNAL` : 'NO SIGNAL';
            const validation = walkForwardValidation(digitSequence);
            const calibration = validation ? Math.max(0, (1 - validation.calibrationError) * 100) : 0;

            if (hasSignal && !pendingAskHoriSignal) {
                pendingAskHoriSignal = {
                    sourceDigit: digitSequence[digitSequence.length - 1],
                    signalDigit: top.digit,
                    probability: top.probability,
                    confidence,
                    strength,
                    regime: result.regime,
                    signalPrice: formatPriceText(prices[prices.length - 1]),
                    duration: resultTickDuration,
                    ticksElapsed: 0
                };
            } else if (!hasSignal && !pendingAskHoriSignal) {
                pendingAskHoriSignal = null;
            }

            askHoriStateEl.textContent = result.regime;
            askHoriSignalEl.textContent = hasSignal
                ? `SIGNAL | DIGIT=${top.digit} | ${strength}`
                : `NO_SIGNAL | REASON=${digitSequence.length < 100 ? 'INSUFFICIENT_SAMPLE' : 'GATE_NOT_PASSED'}`;
            askHoriSignalEl.classList.toggle('is-signal', hasSignal);
            askHoriSummaryEl.innerHTML = `
                <div class="ask-hori-stat"><small>Target</small><strong>${top.digit}</strong></div>
                <div class="ask-hori-stat"><small>Probability</small><strong>${(top.probability * 100).toFixed(2)}%</strong></div>
                <div class="ask-hori-stat"><small>Baseline</small><strong>${(baseline * 100).toFixed(2)}%</strong></div>
                <div class="ask-hori-stat"><small>Lift</small><strong>${lift.toFixed(2)}x</strong></div>
                <div class="ask-hori-stat"><small>Confidence</small><strong>${confidence}/100</strong></div>
                <div class="ask-hori-stat"><small>Calibration</small><strong>${calibration.toFixed(1)}%</strong></div>
            `;
            askHoriReasoningEl.innerHTML = `
                <div><span>Markov-1</span><strong>${(markov1 * 100).toFixed(2)}%</strong></div>
                <div><span>Markov-2</span><strong>${(markov2 * 100).toFixed(2)}%</strong></div>
                <div><span>Markov-3/backoff</span><strong>${(markov3 * 100).toFixed(2)}%</strong></div>
                <div><span>Dynamic probability</span><strong>${(dynamicProbability * 100).toFixed(2)}%</strong></div>
                <div><span>Recent momentum</span><strong>${momentum >= 0 ? '+' : ''}${momentum.toFixed(2)}%</strong></div>
                <div><span>Agreement / entropy</span><strong>${result.agreement.toFixed(1)}% / ${result.entropy.toFixed(3)}</strong></div>
                <div><span>Gate</span><strong>${state}</strong></div>
            `;
            askHoriWindowsEl.innerHTML = `
                <div class="ask-hori-window-row ask-hori-window-head"><span>Window</span><span>Target ${top.digit}</span></div>
                ${dynamic.windows.map(window => `
                    <div class="ask-hori-window-row"><span>${window.size} ticks</span><strong>${(window.probabilities[top.digit] * 100).toFixed(2)}%</strong></div>
                `).join('')}
            `;
            updateAskHoriResultsPanel();
        }

        function walkForwardValidation(sequence, maxTests = 25) {
            const firstTest = Math.max(100, sequence.length - maxTests);
            if (sequence.length <= firstTest) return null;

            let logLoss = 0;
            let brier = 0;
            let calibrationError = 0;
            let tests = 0;
            for (let index = firstTest; index < sequence.length; index++) {
                const result = ensemblePrediction(sequence.slice(0, index));
                const actual = sequence[index];
                const probability = Math.max(result.ensemble[actual], 1e-6);
                logLoss -= Math.log(probability);
                brier += result.ensemble.reduce((sum, value, digit) => {
                    return sum + ((value - (digit === actual ? 1 : 0)) ** 2);
                }, 0);
                calibrationError += Math.abs(probability - 1);
                tests++;
            }
            return {
                logLoss: logLoss / tests,
                brier: brier / tests,
                calibrationError: calibrationError / tests,
                tests
            };
        }

        function updatePredictionEngine(calculationPrices, digitSequence) {
            if (!digitSequence.length) {
                predictionListEl.innerHTML = '';
                engineMetaEl.textContent = 'Current digit: - · Sample: 0 ticks';
                engineRegimeEl.textContent = 'REGIME: -';
                engineSignalEl.textContent = 'NO SIGNAL';
                engineSignalEl.classList.remove('signal');
                engineMetricsEl.innerHTML = '';
                return;
            }

            const result = ensemblePrediction(digitSequence);
            const validation = walkForwardValidation(digitSequence);
            const ranked = result.ensemble.map((probability, digit) => ({ probability, digit }))
                .sort((a, b) => b.probability - a.probability);
            const top = ranked[0];
            const second = ranked[1] || { probability: 0 };
            const sampleSupport = Math.min(100, (digitSequence.length / MAX_HISTORY_COUNT) * 100);
            const stability = Math.max(0, Math.min(100, (1 - (result.divergence / 0.12)) * 100));
            const confidence = Math.round(
                (result.agreement * 0.35) +
                (stability * 0.25) +
                (sampleSupport * 0.20) +
                ((1 - result.entropy) * 100 * 0.20)
            );
            const hasSignal = digitSequence.length >= 100 &&
                top.probability >= 0.13 &&
                (top.probability - second.probability) >= 0.01 &&
                result.agreement >= 58 &&
                stability >= 45;

            predictionListEl.innerHTML = ranked.map((item, rank) => {
                const isTop = rank === 0;
                const modelValues = result.models.slice(1, 4).map(model => `${(model[item.digit] * 100).toFixed(1)}%`).join(' / ');
                return `
                    <div class="prediction-item${isTop ? ' top' : ''}" title="${isTop ? 'Highest ensemble probability' : ''}">
                        <span class="digit">${item.digit}${isTop ? ' ★' : ''}</span>
                        <span class="probability">${(item.probability * 100).toFixed(2)}%</span>
                        <span class="model-probability">M1/M2/M3 ${modelValues}</span>
                    </div>
                `;
            }).join('');

            engineMetaEl.textContent = `Current digit: ${digitSequence[digitSequence.length - 1]} · Sample: ${digitSequence.length} ticks · Top: ${top.digit}`;
            engineRegimeEl.textContent = `REGIME: ${result.regime}`;
            engineSignalEl.textContent = hasSignal ? `SIGNAL: ${top.digit}` : 'NO SIGNAL';
            engineSignalEl.classList.toggle('signal', hasSignal);
            if (hasSignal && !pendingSignal) {
                pendingSignal = {
                    sourceDigit: digitSequence[digitSequence.length - 1],
                    signalDigit: top.digit,
                    probability: top.probability,
                    confidence,
                    regime: result.regime,
                    signalPrice: formatPriceText(calculationPrices[calculationPrices.length - 1]),
                    duration: resultTickDuration,
                    ticksElapsed: 0
                };
            } else if (!pendingSignal) {
                pendingSignal = null;
            }
            updateResultsPanel();
            engineMetricsEl.innerHTML = `
                <div class="metric"><small>Confidence</small><strong>${confidence}/100</strong></div>
                <div class="metric"><small>Model agreement</small><strong>${result.agreement.toFixed(1)}%</strong></div>
                <div class="metric"><small>Regime stability</small><strong>${stability.toFixed(1)}%</strong></div>
                <div class="metric"><small>Entropy</small><strong>${result.entropy.toFixed(3)}</strong></div>
                <div class="metric"><small>Walk-forward</small><strong>${validation ? `LL ${validation.logLoss.toFixed(3)} · B ${validation.brier.toFixed(3)}` : 'Need 100+ ticks'}</strong></div>
            `;
        }

        // ================================================================
        //  COMPUTE PROBABILITIES (FIFO)
        // ================================================================
        function computeProbs() {
            const calculationPrices = prices.slice(-historyCount);
            if (calculationPrices.length === 0) {
                overProbs.fill(0);
                underProbs.fill(0);
                avgUp = 0;
                avgDown = 0;
                avgDigit = 0;
                digitStats = {
                    variance: 0,
                    standardDeviation: 0,
                    chiSquare: 0,
                    autocorrelation: 0,
                    highPct: 0,
                    lowPct: 0,
                    evenPct: 0,
                    oddPct: 0
                };
                renderBars();
                updateStatsSummary();
                updateAdvancedAnalysis([], []);
                updatePredictionEngine([], []);
                updateAskHoriDashboard([]);
                updateInMathDashboard([]);
                return;
            }

            let sumUp = 0,
                sumDown = 0;
            let cntUp = 0,
                cntDown = 0;

            const calculationDiffs = priceDiffs.slice(-Math.max(historyCount - 1, 1));
            for (const d of calculationDiffs) {
                if (d > 0) {
                    sumUp += d;
                    cntUp++;
                } else if (d < 0) {
                    sumDown += Math.abs(d);
                    cntDown++;
                }
            }

            avgUp = cntUp > 0 ? sumUp / cntUp : 0;
            avgDown = cntDown > 0 ? sumDown / cntDown : 0;

            // Calculate cumulative digit probabilities from the same price window.
            // Every digit uses the full 1000-tick sample as its denominator.
            // Over excludes the selected digit; Under excludes the selected digit.
            const digitCounts = new Array(LEVELS).fill(0);
            const digitSequence = [];
            for (const rawPrice of calculationPrices) {
                const priceText = formatPriceText(rawPrice);
                const digit = Number(getLastDigitFromPriceText(priceText));
                if (Number.isInteger(digit) && digit >= 0 && digit < LEVELS) {
                    digitCounts[digit]++;
                    digitSequence.push(digit);
                }
            }

            const total = digitSequence.length;
            const digitSum = digitCounts.reduce((sum, count, digit) => sum + (digit * count), 0);
            avgDigit = total > 0 ? digitSum / total : 0;
            const varianceSum = digitSequence.reduce((sum, digit) => sum + ((digit - avgDigit) ** 2), 0);
            digitStats.variance = total > 0 ? varianceSum / total : 0;
            digitStats.standardDeviation = Math.sqrt(digitStats.variance);

            const expected = total / LEVELS;
            digitStats.chiSquare = expected > 0
                ? digitCounts.reduce((sum, observed) => sum + (((observed - expected) ** 2) / expected), 0)
                : 0;
            const sequenceVariance = varianceSum;
            if (digitSequence.length > 1 && sequenceVariance > 0) {
                let covariance = 0;
                for (let i = 1; i < digitSequence.length; i++) {
                    covariance += (digitSequence[i] - avgDigit) * (digitSequence[i - 1] - avgDigit);
                }
                digitStats.autocorrelation = covariance / sequenceVariance;
            } else {
                digitStats.autocorrelation = 0;
            }

            const highCount = digitCounts.slice(5).reduce((sum, count) => sum + count, 0);
            const evenCount = digitCounts.reduce((sum, count, digit) => sum + (digit % 2 === 0 ? count : 0), 0);
            digitStats.highPct = total > 0 ? (highCount / total) * 100 : 0;
            digitStats.lowPct = total > 0 ? 100 - digitStats.highPct : 0;
            digitStats.evenPct = total > 0 ? (evenCount / total) * 100 : 0;
            digitStats.oddPct = total > 0 ? 100 - digitStats.evenPct : 0;
            updateAdvancedAnalysis(calculationPrices, digitSequence);
            updatePredictionEngine(calculationPrices, digitSequence);
            updateAskHoriDashboard(digitSequence);
            updateInMathDashboard(digitSequence);

            for (let level = 0; level < LEVELS; level++) {
                let overCount = 0;

                for (let digit = 0; digit < LEVELS; digit++) {
                    if (digit > level) overCount += digitCounts[digit];
                }

                overProbs[level] = total > 0 ? (overCount / total) * 100 : 0;
                // Under at the next level is the exact complement of Over here.
                underProbs[level] = level === 0 ? 0 : 100 - overProbs[level - 1];
            }

            renderBars();
            updateStatsSummary();
        }

        function updateCalculationWindow(value) {
            const requested = Number(value);
            if (!Number.isFinite(requested)) return;

            historyCount = Math.min(
                MAX_HISTORY_COUNT,
                Math.max(1, Math.round(requested))
            );
            windowInput.value = historyCount;
            computeProbs();
        }

        windowInput.addEventListener('input', () => {
            updateCalculationWindow(windowInput.value);
        });

        // ================================================================
        //  HANDLE NEW PRICE (FIFO)
        // ================================================================
        function handlePrice(raw) {
            // Normalize through a 2dp string so the popup can read the exact last digit.
            const priceText = formatPriceText(raw);
            const price = Number(priceText);

            // Settle the previous signal against this newly arrived tick.
            settlePendingSignal(price);
            settlePendingAskHoriSignal(price);
            settlePendingInMathSignal(price);

            // FIFO: push price
            prices.push(price);
            if (prices.length > MAX_HISTORY_COUNT) {
                prices.shift();
            }

            // update display
            livePriceEl.textContent = priceText;
            if (previousPrice !== null) {
                const diff = price - previousPrice;
                lastMoveLabel.textContent = 'Δ: ' + (diff >= 0 ? '+' : '') + diff.toFixed(4);
                livePriceEl.className = 'price ' + (diff >= 0 ? 'up' : 'down');

                // store difference in FIFO
                priceDiffs.push(diff);
                if (priceDiffs.length > MAX_HISTORY_COUNT) {
                    priceDiffs.shift();
                }
            } else {
                // first price, no diff
                priceDiffs.push(0);
                if (priceDiffs.length > MAX_HISTORY_COUNT) {
                    priceDiffs.shift();
                }
            }

            previousPrice = price;
            currentPrice = price;

            // update tick count
            tickCountEl.textContent = prices.length + ' ticks';

            // recompute probabilities
            computeProbs(true);

        }

        // ================================================================
        //  WEBSOCKET
        // ================================================================
        function connectWS() {
            socket = new WebSocket(WS_URL);

            socket.onopen = () => {
                isConnected = true;
                statusText.textContent = translations[currentLang].connected;
                statusBadge.classList.add('connected');

                // 1) request history
                socket.send(JSON.stringify({
                    ticks_history: SYMBOL,
                    end: 'latest',
                    count: MAX_HISTORY_COUNT,
                    style: 'ticks',
                    req_id: 1
                }));

                // 2) subscribe to real-time
                socket.send(JSON.stringify({
                    ticks: SYMBOL,
                    subscribe: 1,
                    req_id: 2
                }));
            };

            socket.onmessage = (ev) => {
                try {
                    const data = JSON.parse(ev.data);

                    if (data.msg_type === 'history' && data.history && data.history.prices) {
                        const hist = data.history.prices.map(p => Number(formatPriceText(p)));
                        // load into FIFO
                        prices = hist.slice(-MAX_HISTORY_COUNT);
                        if (prices.length > 0) {
                            previousPrice = prices[prices.length - 1];
                            livePriceEl.textContent = formatPriceText(previousPrice);
                            // build diffs from history
                            priceDiffs = [];
                            for (let i = 1; i < prices.length; i++) {
                                const d = prices[i] - prices[i - 1];
                                priceDiffs.push(Math.round(d * 10000) / 10000);
                            }
                            if (priceDiffs.length > MAX_HISTORY_COUNT) {
                                priceDiffs = priceDiffs.slice(-MAX_HISTORY_COUNT);
                            }
                            tickCountEl.textContent = prices.length + ' ticks';
                            computeProbs();
                        }
                        return;
                    }

                    if (data.msg_type === 'tick' && data.tick && data.tick.quote !== undefined) {
                        const q = Number(data.tick.quote);
                        handlePrice(q);

                    }
                } catch (e) {
                    // ignore
                }
            };

            socket.onclose = () => {
                isConnected = false;
                statusText.textContent = translations[currentLang].disconnected;
                statusBadge.classList.remove('connected');
                setTimeout(connectWS, 3000);
            };

            socket.onerror = () => {
                // will trigger onclose
            };
        }

        // ================================================================
        //  INIT
        // ================================================================
        function init() {
            initTheme();
            initLanguage();
            initChartSwitcher();
            initPredictionControls();
            connectWS();
            typewriter();

            // pre-fill grids
            renderBars();

            // lucide icons
            if (typeof lucide !== 'undefined') {
                lucide.createIcons();
            } else {
                document.addEventListener('DOMContentLoaded', () => {
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                });
            }

            // expose for inline
            window.switchView = switchView;
            window.toggleTheme = toggleTheme;
            window.toggleLanguage = toggleLanguage;
            window.showChart = showChart;

            console.log('✅ Deriv Over/Under Dashboard • 1HZ100V • FIFO • 2dp');
            console.log(`📊 Window: ${historyCount} ticks | Levels: ${LEVELS} | Tick: ${TICK_SIZE}`);
        }

        // go
        document.addEventListener('DOMContentLoaded', init);
        // also if DOM already loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
