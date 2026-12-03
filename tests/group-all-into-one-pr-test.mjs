// Run with Node.js 24 and an installed Renovate 44.109.1 package:
// node tests/group-all-into-one-pr-test.mjs /path/to/node_modules/renovate
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

assert.ok(process.argv[2], 'Pass the path to an installed Renovate package');
const renovate = resolve(process.argv[2]);
const { version } = JSON.parse(await readFile(join(renovate, 'package.json'), 'utf8'));
assert.equal(version, '44.109.1', 'This regression test targets Renovate 44.109.1 internals');
const load = (path) => import(pathToFileURL(join(renovate, 'dist', path)));
const { getConfig } = await load('config/defaults.js');
const { getManagerConfig, mergeChildConfig } = await load('config/index.js');
const { GlobalConfig } = await load('config/global.js');
const { resolveConfigPresets } = await load('config/presets/index.js');
const { getMatchingFiles } = await load('workers/repository/extract/file-match.js');
const { getManagerPackageFiles } = await load('workers/repository/extract/manager-files.js');
const { applyPackageRules } = await load('util/package-rules/index.js');
const { generateBranchName } = await load('workers/repository/updates/branch-name.js');
const { validateConfig } = await load('config/validation.js');
const { massageConfig } = await load('config/massage.js');

const read = async (name) => JSON.parse(await readFile(new URL(`../presets/${name}.json`, import.meta.url), 'utf8'));
const preset = await read('group-all-into-one-pr');
const validation = await validateConfig('repo', massageConfig(preset));
assert.deepEqual(validation.errors, [], 'Preset must be valid repository configuration');
assert.deepEqual(validation.warnings, [], 'Preset must not require global-only configuration');

// Expand the default chain from this working tree; built-in presets such as config:best-practices resolve offline.
const LOCAL = 'local>jeap-admin-ch/jeap-renovate-presets//presets/';
const expand = async (config, overrides) => {
  let result = {};
  for (const ext of config.extends ?? []) {
    const name = ext.startsWith(LOCAL) ? ext.slice(LOCAL.length) : undefined;
    const child = name
      ? await expand(overrides[name] ?? await read(name), overrides)
      : await resolveConfigPresets({ extends: [ext] });
    result = mergeChildConfig(result, child);
  }
  const { extends: _, ...own } = config;
  return mergeChildConfig(result, own);
};
const pythonRule = (rule) => rule.matchCategories?.includes('python');
assert.equal(preset.packageRules.filter(pythonRule).length, 1, 'Preset contains the Python grouping rule');
const withoutPythonRule = { ...preset, packageRules: preset.packageRules.filter((rule) => !pythonRule(rule)) };

const files = {
  'requirements.txt': 'requests==2.31.0\n',
  'requirements-dev.txt': 'pytest==8.0.0\n',
  'setup.py': 'from setuptools import setup\nsetup(name="app", install_requires=["jinja2==3.1.0"])\n',
  '.python-version': '3.12.3\n',
  'pyproject.toml': '[project]\nname = "app"\nversion = "1.0.0"\ndependencies = ["httpx==0.27.0"]\n',
  'Pipfile': '[packages]\nboto3 = "==1.34.0"\n',
  'setup.cfg': '[options]\ninstall_requires =\n    click==8.1.0\n',
  'pom.xml': '<project><modelVersion>4.0.0</modelVersion><groupId>example</groupId><artifactId>app</artifactId><version>1.0.0</version><dependencies><dependency><groupId>org.example</groupId><artifactId>lib</artifactId><version>1.0.0</version></dependency></dependencies></project>',
  '.mvn/wrapper/maven-wrapper.properties': 'distributionUrl=https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.6/apache-maven-3.9.6-bin.zip\n',
  'Dockerfile': 'FROM postgres:17.7\n',
  'docker-compose.yml': 'services:\n  db:\n    image: postgres:17.7\n',
  '.github/workflows/ci.yml': 'on: push\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n',
  'package.json': JSON.stringify({ name: 'app', version: '1.0.0', dependencies: { lodash: '4.17.20' } })
};
const pythonManagers = ['pip_requirements', 'pip_setup', 'pyenv', 'pep621', 'pipenv', 'setup-cfg'];
const otherManagers = ['maven', 'maven-wrapper', 'dockerfile', 'docker-compose', 'github-actions', 'npm'];
const directory = await mkdtemp(join(tmpdir(), 'jeap-group-all-'));

try {
  for (const [file, content] of Object.entries(files)) {
    await mkdir(join(directory, dirname(file)), { recursive: true });
    await writeFile(join(directory, file), content);
  }
  GlobalConfig.set({ localDir: directory, cacheDir: directory });

  const defaults = await expand(await read('default-no-version-bump'), {});
  const before = await expand(await read('default-no-version-bump'), { 'group-all-into-one-pr': withoutPythonRule });
  const extract = async (manager) => {
    const config = getManagerConfig(mergeChildConfig(getConfig(), defaults), manager);
    const packageFiles = await getManagerPackageFiles({ ...config, fileList: getMatchingFiles(config, Object.keys(files)) }) ?? [];
    const deps = packageFiles.flatMap(({ packageFile, deps }) => deps.map((dep) => ({ ...dep, packageFile })));
    assert.ok(deps.length > 0, `${manager} extracts dependencies`);
    return deps;
  };
  const resolveUpdate = async (config, manager, dep, updateType) => {
    const update = await applyPackageRules({
      ...getManagerConfig(mergeChildConfig(getConfig(), config), manager),
      ...dep,
      // Like Renovate's lookup, which defaults packageName to depName before applying package rules.
      packageName: dep.packageName ?? dep.depName,
      depNameSanitized: dep.depName,
      updateType,
      newMajor: 9,
      newMinor: 0,
      newVersion: '9.0.0',
      newValue: '9.0.0'
    });
    generateBranchName(update);
    return { groupName: update.groupName, branchName: update.branchName };
  };

  const [mavenDep] = await extract('maven');
  for (const updateType of ['minor', 'major']) {
    const maven = await resolveUpdate(defaults, 'maven', mavenDep, updateType);
    assert.equal(maven.groupName, 'All dependencies', `Maven ${updateType} updates are grouped`);
    for (const manager of pythonManagers) {
      for (const dep of await extract(manager)) {
        assert.deepEqual(await resolveUpdate(defaults, manager, dep, updateType), maven,
          `Python ${updateType} update ${dep.depName} (${manager}, ${dep.packageFile}) joins the Maven branch`);
      }
    }
    for (const manager of otherManagers) {
      for (const dep of await extract(manager)) {
        assert.deepEqual(await resolveUpdate(defaults, manager, dep, updateType), await resolveUpdate(before, manager, dep, updateType),
          `Python rule leaves ${manager} ${updateType} update ${dep.depName} unchanged`);
      }
    }
  }

  // Reproduce the original issue: without the Python rule, requirements.txt dependencies have no depType and are
  // not matched by matchDepTypes, so each one gets its own pull request.
  const [requirement] = (await extract('pip_requirements')).filter((dep) => dep.packageFile === 'requirements.txt');
  assert.equal(requirement.depType, undefined, 'pip_requirements reports no depType');
  assert.equal((await resolveUpdate(before, 'pip_requirements', requirement, 'minor')).groupName, null, 'Reproduce the ungrouped requirements.txt update');

  console.log('PASS: Python dependencies join the all-dependencies branch; other managers are unaffected by the Python rule; ungrouped requirements.txt updates reproduced without it');
} finally {
  await rm(directory, { recursive: true, force: true });
}
