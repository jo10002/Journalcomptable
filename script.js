// ===== STATE =====
let entries = [];
let currentFilter = 'all';
let formVisible = true;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
    // Set default date to today
    document.getElementById('entryDate').valueAsDate = new Date();
    loadEntries();
    renderEntries();
});

// ===== LOCAL STORAGE =====
function loadEntries() {
    try {
        const data = localStorage.getItem('compta_journal');
        entries = data ? JSON.parse(data) : [];
    } catch (e) {
        entries = [];
        showToast('Erreur de chargement des données', 'error');
    }
}

function saveToStorage() {
    try {
        localStorage.setItem('compta_journal', JSON.stringify(entries));
    } catch (e) {
        showToast('Erreur de sauvegarde - espace insuffisant ?', 'error');
    }
}

// ===== FORMATAGE FCFA =====
function formatFCFA(amount) {
    return new Intl.NumberFormat('fr-FR').format(amount) + ' FCFA';
}

// ===== SAUVEGARDE =====
function saveEntry() {
    const date = document.getElementById('entryDate').value;
    const desc = document.getElementById('entryDesc').value.trim();
    const amountStr = document.getElementById('entryAmount').value;
    const amount = parseInt(amountStr);

    if (!date || !desc || isNaN(amount) || amount <= 0) {
        showToast('Veuillez remplir la date, la description et un montant valide (>0)', 'error');
        return;
    }

    const ref = document.getElementById('entryRef').value.trim() || `OP-${Date.now().toString(36).toUpperCase()}`;
    const tags = document.getElementById('entryTags').value.split(',').map(t => t.trim()).filter(t => t);

    const entry = {
        id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).substr(2),
        date,
        reference: ref,
        type: document.getElementById('entryType').value,
        amount,
        account: document.getElementById('entryAccount').value.trim(),
        description: desc,
        status: document.getElementById('entryStatus').value,
        notes: document.getElementById('entryNotes').value.trim(),
        tags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    entries.unshift(entry);
    saveToStorage();
    renderEntries();
    resetForm();
    showToast('Opération enregistrée ✔️', 'success');
}

// ===== RENDU =====
function renderEntries() {
    const container = document.getElementById('entriesList');
    const search = document.getElementById('searchInput').value.toLowerCase();
    
    let filtered = entries.filter(e => {
        const matchSearch = !search || 
            e.reference.toLowerCase().includes(search) ||
            e.description.toLowerCase().includes(search) ||
            e.account.toLowerCase().includes(search) ||
            e.notes.toLowerCase().includes(search) ||
            e.tags.some(t => t.toLowerCase().includes(search));
            
        const matchFilter = currentFilter === 'all' || e.type === currentFilter || e.status === currentFilter;
        return matchSearch && matchFilter;
    });

    // Calculs financiers
    const recettes = filtered.filter(e => e.type === 'recette' && e.status !== 'annule').reduce((s, e) => s + e.amount, 0);
    const depenses = filtered.filter(e => e.type === 'depense' && e.status !== 'annule').reduce((s, e) => s + e.amount, 0);
    const solde = recettes - depenses;

    document.getElementById('totalRecettes').textContent = formatFCFA(recettes);
    document.getElementById('totalDepenses').textContent = formatFCFA(depenses);
    
    const soldeEl = document.getElementById('solde');
    soldeEl.textContent = formatFCFA(solde);
    soldeEl.className = 'stat-number ' + (solde >= 0 ? 'pos' : 'neg');
    document.getElementById('nbOps').textContent = filtered.length;

    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state"><h3>📭 Aucune opération trouvée</h3><p>Modifiez vos filtres ou ajoutez une nouvelle entrée.</p></div>`;
        return;
    }

    container.innerHTML = filtered.map(e => {
        const dateFR = new Date(e.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
        const typeIcon = { recette: '💵', depense: '💸', transfert: '🔄', acompte: '📦', autre: '📌' }[e.type];
        const amountClass = e.type === 'recette' ? 'amount-recette' : 'amount-depense';
        const statusClass = `status-${e.status}`;
        const statusText = { valide: 'Validé', en_attente: 'En attente', annule: 'Annulé' }[e.status];

        return `
            <div class="entry-card">
                <div class="entry-main">
                    <div class="entry-header">
                        <span class="entry-ref">${escapeHtml(e.reference)}</span>
                        <span class="entry-desc">${escapeHtml(e.description)}</span>
                    </div>
                    <div class="entry-meta">
                        <span>📅 ${dateFR}</span>
                        <span>${typeIcon} ${e.type}</span>
                        <span>👤 ${escapeHtml(e.account || 'Non renseigné')}</span>
                        <span class="status-badge ${statusClass}">${statusText}</span>
                    </div>
                    ${e.notes ? `<div class="entry-notes">${escapeHtml(e.notes)}</div>` : ''}
                    <div class="entry-tags">
                        ${e.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
                    </div>
                </div>
                <div class="entry-amount">
                    <div class="amount-value ${amountClass}">${e.status === 'annule' ? '❌ Annulé' : formatFCFA(e.amount)}</div>
                    <div class="entry-actions">
                        <button class="btn btn-edit" onclick="openEditModal('${e.id}')">✏️</button>
                        <button class="btn btn-danger" onclick="confirmDelete('${e.id}')">🗑️</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ===== ÉDITION =====
function openEditModal(id) {
    const e = entries.find(x => x.id === id);
    if (!e) return;
    document.getElementById('modalEditId').value = id;
    document.getElementById('modalDate').value = e.date;
    document.getElementById('modalRef').value = e.reference;
    document.getElementById('modalType').value = e.type;
    document.getElementById('modalAmount').value = e.amount;
    document.getElementById('modalAccount').value = e.account;
    document.getElementById('modalDesc').value = e.description;
    document.getElementById('modalStatus').value = e.status;
    document.getElementById('modalTags').value = e.tags.join(', ');
    document.getElementById('modalNotes').value = e.notes;
    document.getElementById('editModal').classList.add('active');
}

function closeModal() { document.getElementById('editModal').classList.remove('active'); }

function updateEntry() {
    const id = document.getElementById('modalEditId').value;
    const e = entries.find(x => x.id === id);
    if (!e) return;

    const amount = parseInt(document.getElementById('modalAmount').value);
    if (isNaN(amount) || amount <= 0) { showToast('Montant invalide', 'error'); return; }

    e.date = document.getElementById('modalDate').value;
    e.reference = document.getElementById('modalRef').value.trim() || e.reference;
    e.type = document.getElementById('modalType').value;
    e.amount = amount;
    e.account = document.getElementById('modalAccount').value.trim();
    e.description = document.getElementById('modalDesc').value.trim() || e.description;
    e.status = document.getElementById('modalStatus').value;
    e.tags = document.getElementById('modalTags').value.split(',').map(t => t.trim()).filter(t => t);
    e.notes = document.getElementById('modalNotes').value.trim();
    e.updatedAt = new Date().toISOString();

    saveToStorage(); renderEntries(); closeModal();
    showToast('Opération mise à jour ✔️', 'success');
}

// ===== SUPPRESSION =====
function confirmDelete(id) {
    document.getElementById('confirmTitle').textContent = '⚠️ Supprimer cette opération ?';
    document.getElementById('confirmText').textContent = 'Cette action est irréversible.';
    document.getElementById('confirmActionBtn').onclick = () => { deleteEntry(id); closeConfirm(); };
    document.getElementById('confirmModal').classList.add('active');
}

function confirmClearAll() {
    if (entries.length === 0) { showToast('Aucune donnée à supprimer', 'info'); return; }
    document.getElementById('confirmTitle').textContent = '⚠️ Tout supprimer ?';
    document.getElementById('confirmText').textContent = `${entries.length} opération(s) seront effacées définitivement.`;
    document.getElementById('confirmActionBtn').onclick = () => {
        entries = []; saveToStorage(); renderEntries(); closeConfirm();
        showToast('Journal vidé 🗑️', 'success');
    };
    document.getElementById('confirmModal').classList.add('active');
}

function deleteEntry(id) {
    entries = entries.filter(e => e.id !== id);
    saveToStorage(); renderEntries();
    showToast('Opération supprimée', 'success');
}

function closeConfirm() { document.getElementById('confirmModal').classList.remove('active'); }

// ===== FILTRES & UI =====
function setFilter(filter, btn) {
    currentFilter = filter;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderEntries();
}

function resetForm() {
    document.getElementById('entryDate').valueAsDate = new Date();
    document.getElementById('entryRef').value = '';
    document.getElementById('entryType').value = 'recette';
    document.getElementById('entryAmount').value = '';
    document.getElementById('entryAccount').value = '';
    document.getElementById('entryDesc').value = '';
    document.getElementById('entryStatus').value = 'valide';
    document.getElementById('entryTags').value = '';
    document.getElementById('entryNotes').value = '';
    document.getElementById('editId').value = '';
    document.getElementById('formTitle').textContent = '📝 Nouvelle opération';
}

function toggleForm() {
    const panel = document.getElementById('entryForm');
    const btn = document.getElementById('toggleFormBtn');
    formVisible = !formVisible;
    panel.classList.toggle('collapsed', !formVisible);
    btn.textContent = formVisible ? '📝 Masquer le formulaire' : '✏️ Nouvelle opération';
}

// ===== EXPORT / IMPORT =====
function exportJSON() {
    if (!entries.length) return showToast('Rien à exporter', 'info');
    downloadFile(JSON.stringify(entries, null, 2), `journal_compta_${getDateStr()}.json`, 'application/json');
    showToast(`${entries.length} opérations exportées (JSON)`, 'success');
}

function exportCSV() {
    if (!entries.length) return showToast('Rien à exporter', 'info');
    const headers = ['Date', 'Référence', 'Type', 'Montant_FCFA', 'Compte_Tiers', 'Description', 'Statut', 'Tags', 'Notes'];
    const rows = entries.map(e => [
        e.date, e.reference, e.type, e.amount, `"${(e.account||'').replace(/"/g, '""')}"`, 
        `"${e.description.replace(/"/g, '""')}"`, e.status, `"${e.tags.join(', ')}"`, 
        `"${(e.notes||'').replace(/"/g, '""').replace(/\n/g, ' ')}"`
    ]);
    const csv = [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    downloadFile(csv, `journal_compta_${getDateStr()}.csv`, 'text/csv;charset=utf-8;');
    showToast('Export CSV réussi (compatible Excel)', 'success');
}

function importJSON(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const imported = JSON.parse(e.target.result);
            if (!Array.isArray(imported)) throw new Error();
            const newIds = new Set(entries.map(x => x.id));
            const added = imported.filter(x => !newIds.has(x.id));
            entries = [...added, ...entries];
            saveToStorage(); renderEntries();
            showToast(`${added.length} opération(s) importées ✔️`, 'success');
        } catch { showToast('Fichier JSON invalide', 'error'); }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function downloadFile(content, filename, type) {
    const blob = new Blob(['\ufeff' + content], { type }); // BOM pour Excel
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
}

function getDateStr() { return new Date().toISOString().slice(0, 10); }
function escapeHtml(text) { if (!text) return ''; const d = document.createElement('div'); d.textContent = text; return d.innerHTML; }

// ===== RACCOURCIS =====
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'n') { e.preventDefault(); if (!formVisible) toggleForm(); document.getElementById('entryDate').focus(); }
    if (e.key === 'Escape') { closeModal(); closeConfirm(); }
});