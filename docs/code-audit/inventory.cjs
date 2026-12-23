const fs = require('node:fs'),
  path = require('node:path'),
  ts = require('typescript');
const root = path.resolve(__dirname, '../..');
const walk = (d) =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap((x) =>
      x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)],
    );
const files = walk(path.join(root, 'src'));
const decs = (n) =>
  (ts.canHaveDecorators(n) ? ts.getDecorators(n) || [] : []).map((d) =>
    d.expression.getText(),
  );
const routes = [];
for (const file of files.filter((f) => f.endsWith('.controller.ts'))) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const c of source.statements.filter(ts.isClassDeclaration)) {
    const cd = decs(c),
      base = cd.find((d) => d.startsWith('Controller('));
    if (!base) continue;
    for (const m of c.members.filter(ts.isMethodDeclaration)) {
      const md = decs(m),
        route = md.find((d) =>
          /^(Get|Post|Put|Patch|Delete|All|Options|Head)\(/.test(d),
        );
      if (!route) continue;
      routes.push({
        file: path.relative(root, file).replaceAll('\\', '/'),
        line: source.getLineAndCharacterOfPosition(m.getStart()).line + 1,
        class: c.name.text,
        base,
        method: m.name.getText(),
        route,
        roles: [...cd, ...md].filter((d) => d.startsWith('Roles(')),
        guards: [...cd, ...md].filter((d) => d.startsWith('UseGuards(')),
        public: [...cd, ...md].some((d) => d.startsWith('Public(')),
      });
    }
  }
}
fs.writeFileSync(
  __dirname + '/route-inventory.json',
  JSON.stringify(routes, null, 2),
);
const esc = (s) => String(s).replaceAll('|', '\\|').replaceAll('\n', ' ');
fs.writeFileSync(
  __dirname + '/route-inventory.md',
  `# Static route inventory\n\n${routes.length} decorated routes found in source. This includes controllers that may not be mounted. Empty role metadata is a review flag, not proof of unauthorized access: service ownership checks and guards must also be considered. Global JWT and RolesGuard apply to mounted routes; PermissionGuard is not globally installed.\n\n| File / line | Route | Roles | Local guards | Public |\n|---|---|---|---|---|\n` +
    routes
      .map(
        (r) =>
          `| [${r.class}.${r.method}](../../${r.file}:${r.line}) | ${esc(r.base + ' ' + r.route)} | ${esc(r.roles.join('; ') || 'None declared')} | ${esc(r.guards.join('; ') || 'None declared')} | ${r.public} |`,
      )
      .join('\n') +
    '\n',
);
const courses = require('../../src/database/seeds/course/course.seed.json');
const extra = {
  'BSC-MATHS': 'Missing science-stream condition (P06).',
  'BSC-STAT':
    'Check science-stream condition; subject presence alone is insufficient.',
  'BSC-BIOINFO': 'Missing science-stream prerequisite.',
  'BSC-COMPMATHS':
    'Major-subject/science gates and precedence of explicit SC/ST thresholds need resolution.',
  'BSC-FOODTECH': 'Physics + Chemistry condition omits Biology OR Mathematics.',
  'BA-AFSALULULAMA':
    'Missing qualification context. The source index cell is blank on p.22.',
  BMMC: 'Require optional Journalism for the 10 points.',
  'BBA-AVIATION-HOSPITALITY':
    'The 75 points require the specified VHSE or CBSE qualification.',
  'BSC-CFD': 'Require the concerned VHSE specialization for 50 marks.',
  'BA-FUNC-ENG':
    'The five qualifying subjects are checked only among electives. See L09.',
  'BSC-IDF':
    'No supported programme formula identified in supplied table; require governing order.',
  'BA-SOCSCI':
    'Generic programme must not silently substitute for separate History/Economics source rows.',
};
function issues(c) {
  let out = [
    'Shared normalization, pass/recognition, relaxation, freshness and tie-break defects apply; this row is not certified.',
  ];
  if (extra[c.courseCode]) out.push(extra[c.courseCode]);
  const s = JSON.stringify(c.indexRule);
  if (s.includes('"length"'))
    out.push(
      'Uses unregistered length operator; fallback can silently produce zero. Elective count must be commerce-specific.',
    );
  if (s.includes('commerceSubjectCount'))
    out.push(
      'commerceSubjectCount is not populated by the active context builder.',
    );
  if (s.includes('ComputerScience'))
    out.push('ComputerScience key differs from Computer Science subject name.');
  if (s.includes('totalMarks"'))
    out.push('totalMarks input differs from active totalMarksObtained.');
  if (!c.isInCap)
    out.push(
      'Non-CAP route: prevent ordinary CAP option submission/allotment; aptitude input needs dedicated workflow.',
    );
  if (
    ['BSC-CS', 'BSC-CS-AIML', 'ISC-CS-AIML', 'BSC-CYBERSEC'].includes(
      c.courseCode,
    )
  )
    out.push('Require science stream with Mathematics.');
  if (['ISC-CS-AIML', 'BSC-AIML', 'BSC-CYBERSEC'].includes(c.courseCode))
    out.push('Verify Mathematics was a major subject.');
  if (
    [
      'BA-MAL',
      'BA-HIN',
      'BA-SANS',
      'BA-KAN',
      'BA-ARABIC',
      'BA-FUNC-HIN',
    ].includes(c.courseCode)
  )
    out.push('Preserve additional and optional language roles separately.');
  return out.join(' ');
}
fs.writeFileSync(
  __dirname + '/course-matrix.md',
  `# Checked-in course seed review\n\nAll ${courses.length} seed offerings are listed. Shared defects are described in the audit; absence of an extra row-specific finding does not certify a formula. The prospectus has 61 grouped programme rows, so the seed count is not itself an error. Database overrides were not inspected. Compare with [source rule catalogue](../prospectus-analysis/prospectus-rules.md).\n\n| Code | Programme | Eligibility JSON | Base index JSON | Review finding |\n|---|---|---|---|---|\n` +
    courses
      .map(
        (c) =>
          `| ${c.courseCode} | ${esc(c.courseName)} | \`${esc(JSON.stringify(c.eligibilityRule))}\` | \`${esc(JSON.stringify(c.indexRule))}\` | ${esc(issues(c))} |`,
      )
      .join('\n') +
    '\n',
);
console.log(
  JSON.stringify({
    routes: routes.length,
    courses: courses.length,
    sourceFiles: files.length,
  }),
);
