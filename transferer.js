// Copie les comptes de ce PC (donnees/comptes.json) vers la base Neon, avant la mise en ligne.
// Un compte déjà présent en ligne n'est jamais remplacé.
const fs = require('fs'), path = require('path'), readline = require('readline');
const { Client } = require('pg');
const { Comptes } = require('./comptes');

async function transferer(url, fichier = path.join(__dirname, 'donnees', 'comptes.json')) {
  const comptes = Object.values(JSON.parse(fs.readFileSync(fichier, 'utf8')).comptes);
  await (await new Comptes({ url }).ouvrir()).fermer(); // crée les tables si besoin
  const base = new Client({ connectionString: url });
  await base.connect();
  let copies = 0;
  try {
    for (const c of comptes) {
      const cle = c.pseudo.normalize('NFKC').toLowerCase();
      copies += (await base.query('INSERT INTO comptes (id, cle, data) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [c.id, cle, JSON.stringify(c)])).rowCount;
    }
  } finally { await base.end(); }
  return { total: comptes.length, copies };
}
module.exports = { transferer };

if (require.main === module) {
  if (!fs.existsSync(path.join(__dirname, 'donnees', 'comptes.json'))) {
    console.log("Je ne trouve pas donnees\\comptes.json. Copie ton dossier donnees ici, a cote de ce fichier, puis recommence.");
    process.exit(1);
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question("Colle l'adresse Neon (clic droit pour coller), puis Entree :\n> ", async (r) => {
    rl.close();
    const url = (r.match(/postgres(?:ql)?:\/\/[^\s'"]+/) || [])[0];
    if (!url) { console.log("Cette adresse ne va pas : elle doit commencer par postgresql://"); process.exitCode = 1; return; }
    try {
      const { total, copies } = await transferer(url);
      console.log(`\nC'est bon : ${copies} compte(s) copie(s) sur ${total}.` + (copies < total ? ' Les autres etaient deja en ligne.' : ''));
    } catch (e) { console.log('\nCa n\'a pas marche : ' + e.message); process.exitCode = 1; }
  });
}
