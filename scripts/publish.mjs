// Primeiro deploy a partir de uma cópia limpa, para o repositório autorizado.
// Pré-requisitos: Git, GitHub CLI autenticado na conta correta e Node 24.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const run = (bin, ...args) =>
  execFileSync(bin, args, { stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8' }).trim()
const owner = 'PrepMedInsana'
const repo = owner + '/evolui'
if (existsSync('.git'))
  throw Error('Use o script apenas em uma cópia nova do ZIP. Para atualizar, use git push.')
const account = JSON.parse(run('gh', 'api', 'user'))
if (account.login.toLowerCase() !== owner.toLowerCase())
  throw Error('Entre no GitHub CLI como ' + owner + '.')
console.log('Preparando o primeiro deploy em ' + repo)
run('git', 'init', '-b', 'main')
run(
  'git',
  'add',
  '.env.example',
  '.github',
  '.gitignore',
  'README.md',
  'index.html',
  'package.json',
  'package-lock.json',
  'public',
  'scripts',
  'src',
  'supabase',
  'tests',
  'tsconfig.json',
  'vite.config.ts',
  'WhatsApp.txt',
)
run(
  'git',
  '-c',
  'user.name=' + account.login,
  '-c',
  'user.email=' + account.id + '+' + account.login + '@users.noreply.github.com',
  'commit',
  '-m',
  'Evolui • PWA para o internato',
)
run(
  'gh',
  'repo',
  'create',
  repo,
  '--public',
  '--description',
  'Evolui • Modelos de atendimento, rascunhos temporários e exames',
)
run('git', 'remote', 'add', 'origin', 'https://github.com/' + repo + '.git')
run(
  'git',
  '-c',
  'credential.helper=',
  '-c',
  'credential.helper=!gh auth git-credential',
  'push',
  '-u',
  'origin',
  'main',
)
try {
  run('gh', 'api', 'repos/' + repo + '/pages', '--method', 'POST', '-f', 'build_type=workflow')
  console.log('Pages ativado. Acompanhe o build em https://github.com/' + repo + '/actions')
  await new Promise((r) => setTimeout(r, 3000))
  run('gh', 'workflow', 'run', 'deploy.yml', '--repo', repo, '--ref', 'main')
} catch {
  console.log(
    'No GitHub, confira Settings → Pages → GitHub Actions e inicie o workflow deploy.yml pela aba Actions.',
  )
  process.exitCode = 1
}
