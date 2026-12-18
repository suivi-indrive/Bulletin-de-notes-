const STORAGE_KEY = 'bulletin_scolaire_data_v10';

const DEFAULT_MATIERES = [
  { id: 'm1', nom: 'Anglais', bareme: 10, coef: 1 },
  { id: 'm2', nom: 'Malagasy', bareme: 10, coef: 1 },
  { id: 'm3', nom: 'Français', bareme: 10, coef: 1 },
  { id: 'm4', nom: 'Problème', bareme: 10, coef: 1 },
  { id: 'm5', nom: 'Mathématiques', bareme: 10, coef: 1 },
  { id: 'm6', nom: 'Sciences et Technologies', bareme: 10, coef: 1 },
  { id: 'm7', nom: 'F.O.V', bareme: 10, coef: 1 },
  { id: 'm8', nom: 'Géographie', bareme: 10, coef: 1 },
  { id: 'm9', nom: 'Vakitény', bareme: 10, coef: 1 },
  { id: 'm10', nom: 'Lecture', bareme: 10, coef: 1 },
  { id: 'm11', nom: 'Dictée', bareme: 10, coef: 1 },
  { id: 'm12', nom: 'Soratononina', bareme: 10, coef: 1 },
  { id: 'm13', nom: 'Chant / Récitation', bareme: 10, coef: 1 },
  { id: 'm14', nom: 'Dessin', bareme: 10, coef: 1 },
  { id: 'm15', nom: 'Atelier', bareme: 10, coef: 1 }
];

const DEFAULT_SEUILS = [
  { min: 8, text: 'Très Bien - Félicitations' },
  { min: 7, text: 'Bien - Tableau d’honneur' },
  { min: 6, text: 'Assez Bien - Encouragements' },
  { min: 5, text: 'Passable - Peut mieux faire' },
  { min: 0, text: 'Insuffisant - Doit redoubler d’efforts' }
];

let state = loadState();

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try { return JSON.parse(raw); } catch (e) {}
  }
  return {
    ecole: 'ÉCOLE PRIMAIRE PRIVÉE',
    annee: '2026-2027',
    matieres: JSON.parse(JSON.stringify(DEFAULT_MATIERES)),
    eleves: [],
    notes: {},
    seuils: JSON.parse(JSON.stringify(DEFAULT_SEUILS))
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function genId(prefix = 'id') {
  return prefix + '_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
}

/* ---------- CALCULS & CLASSEMENT ---------- */
function getObservation(moyenne) {
  const sorted = [...state.seuils].sort((a, b) => b.min - a.min);
  for (const s of sorted) {
    if (moyenne >= s.min) return s.text;
  }
  return 'Insuffisant';
}

function calcEleveStats(eleveId, periode) {
  const eleveNotes = state.notes[eleveId] || {};
  let totalPoints = 0;
  let totalMax = 0;
  let totalCoef = 0;
  let totalNotesSur10Coef = 0;
  const details = [];

  state.matieres.forEach(m => {
    let val = null;
    if (periode === 'annuel') {
      const vals = [1, 2, 3]
        .map(t => eleveNotes[t]?.[m.id])
        .filter(v => v !== undefined && v !== null && v !== '');
      if (vals.length > 0) {
        val = vals.reduce((a, b) => a + Number(b), 0) / vals.length;
      }
    } else {
      const v = eleveNotes[periode]?.[m.id];
      if (v !== undefined && v !== null && v !== '') val = Number(v);
    }

    const coef = Number(m.coef) || 1;
    const bareme = Number(m.bareme) || 10;
    const note = val !== null ? val : 0;
    const noteSur10 = (note / bareme) * 10;

    totalPoints += note * coef;
    totalMax += bareme * coef;
    totalCoef += coef;
    totalNotesSur10Coef += noteSur10 * coef;

    details.push({
      ...m,
      note: val !== null ? note : null,
      notePonderee: val !== null ? note * coef : null,
      maxPondere: bareme * coef
    });
  });

  const moyenne10 = totalCoef > 0 ? totalNotesSur10Coef / totalCoef : 0;
  return {
    totalPoints: Number(totalPoints.toFixed(2)),
    totalMax: Number(totalMax.toFixed(2)),
    moyenne10: Number(moyenne10.toFixed(2)),
    details,
    observation: getObservation(moyenne10)
  };
}

function getClassement(periode) {
  const list = state.eleves.map(el => ({
    ...el,
    stats: calcEleveStats(el.id, periode)
  }));
  list.sort((a, b) => b.stats.moyenne10 - a.stats.moyenne10);

  list.forEach((item, idx) => {
    if (idx > 0 && item.stats.moyenne10 === list[idx - 1].stats.moyenne10) {
      item.rang = list[idx - 1].rang;
      item.exAequo = true;
    } else {
      item.rang = idx + 1;
      item.exAequo = false;
    }
  });
  return list;
}

function formatRang(rang, exAequo) {
  const suffix = rang === 1 ? 'er' : 'e';
  return `${rang}${suffix}${exAequo ? ' ex' : ''}`;
}

/* ---------- NAVIGATION ---------- */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
    renderAll();
  });
});

/* ---------- RENDUS ---------- */
function renderAll() {
  document.getElementById('header-info').textContent = `${state.ecole} • ${state.annee}`;
  renderDashboard();
  renderElevesTable();
  renderMatieresTable();
  renderSelects();
  renderNotesForm();
  renderBulletin();
  renderSettings();
}

function renderDashboard() {
  const periode = document.getElementById('dash-trimestre').value;
  const classement = getClassement(periode);

  document.getElementById('stat-eleves').textContent = state.eleves.length;
  document.getElementById('stat-matieres').textContent = state.matieres.length;

  const avgClass = classement.length > 0
    ? classement.reduce((acc, el) => acc + el.stats.moyenne10, 0) / classement.length
    : 0;
  document.getElementById('stat-moyenne').textContent = avgClass.toFixed(2);

  const tbody = document.querySelector('#classement-table tbody');
  tbody.innerHTML = classement.length === 0
    ? '<tr><td colspan="6" class="text-center">Aucun élève enregistré.</td></tr>'
    : classement.map(el => `
      <tr>
        <td class="text-center"><strong>${formatRang(el.rang, el.exAequo)}</strong></td>
        <td class="text-center">${el.numero}</td>
        <td>${el.nom}</td>
        <td class="text-center">${el.stats.totalPoints}/${el.stats.totalMax}</td>
        <td class="text-center"><strong>${el.stats.moyenne10.toFixed(2)}</strong></td>
        <td>${el.stats.observation}</td>
      </tr>
    `).join('');
}

document.getElementById('dash-trimestre').addEventListener('change', renderDashboard);

function renderElevesTable() {
  const tbody = document.querySelector('#eleves-table tbody');
  const sorted = [...state.eleves].sort((a, b) => a.numero - b.numero);
  tbody.innerHTML = sorted.length === 0
    ? '<tr><td colspan="4" class="text-center">Aucun élève.</td></tr>'
    : sorted.map(el => `
      <tr>
        <td class="text-center">${el.numero}</td>
        <td>${el.nom}</td>
        <td class="text-center">${el.classe}</td>
        <td class="text-center">
          <button class="btn btn-primary btn-sm" onclick="editEleve('${el.id}')">Édit.</button>
          <button class="btn btn-danger btn-sm" onclick="deleteEleve('${el.id}')">Suppr.</button>
        </td>
      </tr>
    `).join('');
}

function renderMatieresTable() {
  const tbody = document.querySelector('#matieres-table tbody');
  tbody.innerHTML = state.matieres.map(m => `
    <tr>
      <td>${m.nom}</td>
      <td class="text-center">/${m.bareme}</td>
      <td class="text-center">${m.coef}</td>
      <td class="text-center">
        <button class="btn btn-primary btn-sm" onclick="editMatiere('${m.id}')">Édit.</button>
        <button class="btn btn-danger btn-sm" onclick="deleteMatiere('${m.id}')">Suppr.</button>
      </td>
    </tr>
  `).join('');
}

function renderSelects() {
  const notesEl = document.getElementById('notes-eleve');
  const bulEl = document.getElementById('bul-eleve');
  const prevNotes = notesEl.value;
  const prevBul = bulEl.value;

  const opts = state.eleves.map(el => `<option value="${el.id}">${el.numero}. ${el.nom} (${el.classe})</option>`).join('');
  notesEl.innerHTML = opts || '<option value="">Aucun élève</option>';
  bulEl.innerHTML = opts || '<option value="">Aucun élève</option>';

  if (state.eleves.some(e => e.id === prevNotes)) notesEl.value = prevNotes;
  if (state.eleves.some(e => e.id === prevBul)) bulEl.value = prevBul;
}

function renderNotesForm() {
  const eleveId = document.getElementById('notes-eleve').value;
  const trim = document.getElementById('notes-trimestre').value;
  const container = document.getElementById('notes-container');

  if (!eleveId) {
    container.innerHTML = '<p style="color:#64748b;padding:10px 0;">Ajoutez d’abord un élève dans l’onglet Élèves.</p>';
    return;
  }

  const saved = state.notes[eleveId]?.[trim] || {};
  container.innerHTML = state.matieres.map(m => `
    <div class="note-row">
      <div>
        <strong>${m.nom}</strong>
        <div class="note-meta">Coef: ${m.coef}</div>
      </div>
      <input type="number" step="0.25" min="0" max="${m.bareme}"
        class="note-input" data-mid="${m.id}" value="${saved[m.id] ?? ''}" placeholder="0">
      <div class="note-meta">/ ${m.bareme}</div>
    </div>
  `).join('');
}

document.getElementById('notes-eleve').addEventListener('change', renderNotesForm);
document.getElementById('notes-trimestre').addEventListener('change', renderNotesForm);

document.getElementById('btn-save-notes').addEventListener('click', () => {
  const eleveId = document.getElementById('notes-eleve').value;
  const trim = document.getElementById('notes-trimestre').value;
  if (!eleveId) return;

  if (!state.notes[eleveId]) state.notes[eleveId] = {};
  if (!state.notes[eleveId][trim]) state.notes[eleveId][trim] = {};

  document.querySelectorAll('.note-input').forEach(inp => {
    const val = inp.value.trim();
    if (val === '') {
      delete state.notes[eleveId][trim][inp.dataset.mid];
    } else {
      state.notes[eleveId][trim][inp.dataset.mid] = parseFloat(val);
    }
  });

  saveState();
  alert('Notes enregistrées avec succès !');
  renderDashboard();
  renderBulletin();
});

function renderBulletin() {
  const eleveId = document.getElementById('bul-eleve').value;
  const periode = document.getElementById('bul-trimestre').value;
  const area = document.getElementById('bulletin-print-area');

  if (!eleveId) {
    area.innerHTML = '<p class="text-center">Sélectionnez un élève pour afficher son bulletin.</p>';
    return;
  }

  const classement = getClassement(periode);
  const el = classement.find(e => e.id === eleveId);
  if (!el) return;

  const titrePeriode = periode === 'annuel' ? 'BULLETIN ANNUEL' : `BULLETIN DU ${periode}${periode === '1' ? 'ER' : 'ÈME'} TRIMESTRE`;

  const rows = el.stats.details.map(d => `
    <tr>
      <td>${d.nom}</td>
      <td class="text-center">${d.note !== null ? d.note.toFixed(2) : '-'} / ${d.bareme}</td>
      <td class="text-center">${d.coef}</td>
      <td class="text-center">${d.notePonderee !== null ? d.notePonderee.toFixed(2) : '-'} / ${d.maxPondere}</td>
    </tr>
  `).join('');

  area.innerHTML = `
    <div class="bul-header">
      <h2>${state.ecole}</h2>
      <div><strong>${titrePeriode}</strong></div>
      <div>Année scolaire : ${el.annee}</div>
    </div>
    <div class="bul-info">
      <div><strong>Nom et Prénom :</strong> ${el.nom}</div>
      <div><strong>Classe :</strong> ${el.classe}</div>
      <div><strong>Numéro :</strong> ${el.numero}</div>
      <div><strong>Effectif :</strong> ${state.eleves.length} élève(s)</div>
    </div>
    <table class="bul-table">
      <thead>
        <tr>
          <th>MATIÈRES</th>
          <th>NOTE</th>
          <th>COEF</th>
          <th>TOTAL PONDÉRÉ</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="bul-summary">
      <div><strong>Total des points :</strong> ${el.stats.totalPoints} / ${el.stats.totalMax}</div>
      <div><strong>Moyenne générale :</strong> ${el.stats.moyenne10.toFixed(2)} / 10</div>
      <div><strong>Rang :</strong> ${formatRang(el.rang, el.exAequo)} / ${state.eleves.length}</div>
      <div><strong>Observation :</strong> ${el.stats.observation}</div>
    </div>
    <div class="bul-signatures">
      <div class="sig-box">Signature des parents</div>
      <div class="sig-box">La Directrice</div>
    </div>
  `;
}

document.getElementById('bul-eleve').addEventListener('change', renderBulletin);
document.getElementById('bul-trimestre').addEventListener('change', renderBulletin);

/* ---------- CRUD ÉLÈVES ---------- */
document.getElementById('form-eleve').addEventListener('submit', e => {
  e.preventDefault();
  const id = document.getElementById('eleve-id').value;
  const data = {
    nom: document.getElementById('eleve-nom').value.trim(),
    classe: document.getElementById('eleve-classe').value.trim(),
    numero: parseInt(document.getElementById('eleve-numero').value, 10),
    annee: document.getElementById('eleve-annee').value.trim()
  };

  if (id) {
    const idx = state.eleves.findIndex(x => x.id === id);
    if (idx > -1) state.eleves[idx] = { ...state.eleves[idx], ...data };
  } else {
    state.eleves.push({ id: genId('el'), ...data });
  }
  resetEleveForm();
  saveState();
  renderAll();
});

window.editEleve = id => {
  const el = state.eleves.find(x => x.id === id);
  if (!el) return;
  document.getElementById('eleve-id').value = el.id;
  document.getElementById('eleve-nom').value = el.nom;
  document.getElementById('eleve-classe').value = el.classe;
  document.getElementById('eleve-numero').value = el.numero;
  document.getElementById('eleve-annee').value = el.annee;
  document.getElementById('form-eleve-title').textContent = 'Modifier un élève';
  document.getElementById('btn-cancel-eleve').classList.remove('hidden');
};

window.deleteEleve = id => {
  if (!confirm('Supprimer cet élève et toutes ses notes ?')) return;
  state.eleves = state.eleves.filter(x => x.id !== id);
  delete state.notes[id];
  saveState();
  renderAll();
};

function resetEleveForm() {
  document.getElementById('form-eleve').reset();
  document.getElementById('eleve-id').value = '';
  document.getElementById('eleve-annee').value = state.annee;
  document.getElementById('form-eleve-title').textContent = 'Ajouter un élève';
  document.getElementById('btn-cancel-eleve').classList.add('hidden');
}
document.getElementById('btn-cancel-eleve').addEventListener('click', resetEleveForm);

/* ---------- CRUD MATIÈRES ---------- */
document.getElementById('form-matiere').addEventListener('submit', e => {
  e.preventDefault();
  const id = document.getElementById('matiere-id').value;
  const data = {
    nom: document.getElementById('matiere-nom').value.trim(),
    bareme: parseFloat(document.getElementById('matiere-bareme').value),
    coef: parseFloat(document.getElementById('matiere-coef').value)
  };
  if (id) {
    const idx = state.matieres.findIndex(x => x.id === id);
    if (idx > -1) state.matieres[idx] = { ...state.matieres[idx], ...data };
  } else {
    state.matieres.push({ id: genId('m'), ...data });
  }
  resetMatiereForm();
  saveState();
  renderAll();
});

window.editMatiere = id => {
  const m = state.matieres.find(x => x.id === id);
  if (!m) return;
  document.getElementById('matiere-id').value = m.id;
  document.getElementById('matiere-nom').value = m.nom;
  document.getElementById('matiere-bareme').value = m.bareme;
  document.getElementById('matiere-coef').value = m.coef;
  document.getElementById('form-matiere-title').textContent = 'Modifier une matière';
  document.getElementById('btn-cancel-matiere').classList.remove('hidden');
};

window.deleteMatiere = id => {
  if (!confirm('Supprimer cette matière ?')) return;
  state.matieres = state.matieres.filter(x => x.id !== id);
  saveState();
  renderAll();
};

function resetMatiereForm() {
  document.getElementById('form-matiere').reset();
  document.getElementById('matiere-id').value = '';
  document.getElementById('form-matiere-title').textContent = 'Ajouter une matière';
  document.getElementById('btn-cancel-matiere').classList.add('hidden');
}
document.getElementById('btn-cancel-matiere').addEventListener('click', resetMatiereForm);

/* ---------- PARAMÈTRES & SAUVEGARDE ---------- */
function renderSettings() {
  document.getElementById('set-ecole').value = state.ecole;
  document.getElementById('set-annee').value = state.annee;
  document.getElementById('seuils-list').innerHTML = state.seuils.map((s, i) => `
    <div class="form-row-2" style="margin-bottom:6px;">
      <input type="number" step="0.5" class="seuil-min" data-idx="${i}" value="${s.min}" placeholder="Moy. min">
      <input type="text" class="seuil-text" data-idx="${i}" value="${s.text}" placeholder="Observation">
    </div>
  `).join('');
}

document.getElementById('btn-save-ecole').addEventListener('click', () => {
  state.ecole = document.getElementById('set-ecole').value.trim() || 'ÉCOLE';
  state.annee = document.getElementById('set-annee').value.trim() || '2026-2027';
  saveState();
  renderAll();
  alert('Informations enregistrées !');
});

document.getElementById('btn-save-seuils').addEventListener('click', () => {
  const mins = document.querySelectorAll('.seuil-min');
  const texts = document.querySelectorAll('.seuil-text');
  state.seuils = Array.from(mins).map((el, i) => ({
    min: parseFloat(el.value) || 0,
    text: texts[i].value.trim()
  }));
  saveState();
  renderAll();
  alert('Seuils mis à jour !');
});

document.getElementById('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `bulletin_scolaire_${state.annee}.json`;
  a.click();
});

document.getElementById('input-import').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (data.matieres && data.eleves) {
        state = data;
        saveState();
        renderAll();
        alert('Données importées avec succès !');
      } else {
        alert('Fichier invalide.');
      }
    } catch {
      alert('Erreur lors de la lecture du fichier JSON.');
    }
  };
  reader.readAsText(file);
});

document.getElementById('btn-reset').addEventListener('click', () => {
  if (!confirm('Voulez-vous vraiment tout effacer ?')) return;
  localStorage.removeItem(STORAGE_KEY);
  state = loadState();
  renderAll();
});

renderAll();
