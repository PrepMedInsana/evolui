# Evolui · guia técnico e de operação

O Evolui ajuda a redigir uma nota temporária, transcrever exames e levar o texto revisado ao prontuário. A demonstração usa somente casos inventados. O app não interpreta exames, recomenda condutas ou se integra diretamente ao prontuário.

## 1. O que já está configurado

- O projeto Supabase **Evolui**, na região de São Paulo, tem login por e-mail, esquema instalado, RLS, publicação Realtime e limpeza por minuto. Use o [painel do projeto](https://supabase.com/dashboard/project/ldmguexwisdcjgdkdgbn). Não execute o SQL novamente nesse projeto para iniciar.
- A URL e a chave publicável desse projeto estão em `.env.example`. O build usa esses valores se as variáveis de ambiente estiverem vazias. A chave é pública por natureza. A proteção dos registros depende da sessão e das políticas do banco.
- O Evolui está no [GitHub Pages](https://prepmedinsana.github.io/evolui/). Para verificar uma atualização, confira o último deploy e abra a demonstração. O passo a passo abaixo também atende uma primeira publicação a partir do ZIP.
- Antes de convidar colegas, confira as URLs, o envio de e-mails, o teste com duas contas e a autorização do serviço. O texto em `WhatsApp.txt` está pronto para encaminhar depois dessas verificações.

### Para experimentar em menos de um minuto

1. Abra **Explorar demonstração → Novo rascunho** e escolha **Visita**, **Consulta** ou **Plantão**. Preencha um campo com um exemplo inventado. Em **Prévia**, confira como o texto omite os itens vazios. **Texto livre** permite alterar a estrutura. Se modificar os títulos ou a ordem, o texto integral passa a valer para a cópia.
2. Em **Modelos → Guiados**, escolha um dos 23 roteiros. Filtre pela rotina ou busque siglas como FAV, HGT, AIH e APAC. Use **Duplicar** para personalizar uma cópia. Se a nota já tiver texto, confirme o destino ao inserir um roteiro.
3. Abra **Exames → Todas** e busque uma máscara. Preencha com unidades e, se desejar, informe o horário. Escolha outra máscara para juntar os resultados na prévia. Confirme o caso e anexe o conjunto antes de trocar de tela. Só os resultados anexados entram no rascunho sincronizado.
4. Confira o texto, use **Copiar e Apagar** e experimente **Desfazer**. Ao sair da demonstração, os dados fictícios são descartados.

### Fotografias, imagens e PDFs

Em **Exames**, escolha **Fotografar** (a câmera depende do navegador) ou **Imagem ou PDF**. Selecione até 12 arquivos, com limite de 25 MB cada e 50 MB no total. JPG, PNG e WebP são boas opções. HEIC precisa de suporte do navegador. PDFs com senha não são abertos.

1. Escolha a página. Use **Girar** se necessário. Arraste sobre a área dos resultados para recortar ou use os controles de margens. Deixe de fora nome, prontuário, documentos, datas de nascimento, códigos de barras e outros identificadores.
2. Toque em **Transcrever**. O leitor usa a camada de texto da página inteira do PDF quando disponível. Em fotos, recortes e digitalizações, aplica OCR em português. Se um PDF combinar texto e imagem ou vier com colunas fora de ordem, use **Ler como imagem** e confira novamente.
3. Compare com o original. Confira sinal, vírgula decimal, separador de milhar, unidade, lateralidade, negações, resultados ausentes e valores de referência. Corrija o texto e marque a confirmação. A detecção de possíveis identificadores é parcial. A responsabilidade pela revisão é de quem transcreve.
4. Use **Incluir e avançar** para processar outra página ou **Incluir na prévia** para terminar. A prévia pode combinar transcrições e máscaras. Confirme o caso e selecione **Anexar** ou copie o texto revisado. O Evolui não envia nada diretamente ao sistema do hospital.

O app usa [PDF.js](https://mozilla.github.io/pdf.js/) e [Tesseract.js](https://github.com/naptha/tesseract.js) com recursos estáticos servidos no próprio site. Após a instalação completa do service worker, a demonstração do site funciona offline com o leitor. Os arquivos selecionados são processados na memória da página. Apenas o texto anexado passa a integrar o rascunho individual sujeito ao prazo original. O app não apaga cópias da galeria, do gerenciador de arquivos, de backups ou da área de transferência. Não fotografe prontuários ou laudos sem autorização institucional. Para treino use material fictício.

### Revisão local de exames e escrita

- **Exames → Colar e revisar** aceita texto. Para fotografias ou PDFs, recorte a região de interesse e use **Revisar com IA** após transcrever. O leitor retira cabeçalhos e identificadores reconhecidos antes de mostrar a transcrição editável. Confira eventuais perdas na imagem. A triagem é parcial e não garante anonimato.
- **Agora → Revisar com IA** abre um editor temporário. Escolha um campo da consulta, da evolução ou dos exames anexados. Edite a entrada, compare com a sugestão, confira e aplique. Se o rascunho mudar enquanto isso, reabra a revisão. Texto digitado diretamente na nota continua sujeito ao salvamento automático. Alguns identificadores reconhecíveis interrompem esse salvamento, mas outros podem passar. Nunca comece com dados identificáveis.
- A revisão básica usa regras em português, um dicionário de grafias e distância de edição ponderada. A tabela destaca leituras como `4,O` e conserva o separador original. Confira valores, unidades, limites, siglas e intervalos de referência. A tabela é auxiliar e não substitui o laudo. Um traço representa uma unidade ou um valor não reconhecido.
- Em **Meu dicionário de OCR**, cadastre uma grafia próxima de um analito da lista. Até 100 pares ficam separados por usuário no navegador, são limpos ao sair e ficam apenas na memória na demonstração. Não entram em modelos compartilhados ou exportados.
- Para ativar o modelo generativo opcional, abra **IA de escrita · Qwen3**, baixe o [GGUF oficial Qwen3-0.6B Q8_0](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/blob/main/Qwen3-0.6B-Q8_0.gguf) em dispositivo pessoal e escolha **Selecionar modelo e revisar**. O download é externo e tem 639 MB. Guarde o arquivo para selecioná-lo de novo em outra sessão. Não instale pesos no computador compartilhado. O modelo não é especializado nem validado para assistência clínica.
- O app confere o SHA-256 do arquivo antes da execução. O [wllama](https://github.com/ngxson/wllama) usa WebAssembly em um worker local e exige memória livre e suporte do navegador. Cada trecho de até 600 caracteres usa um contexto novo. O processamento pode demorar ou falhar em aparelhos com pouca memória. O runtime entra no cache do PWA, os pesos ficam com o usuário. O arquivo HTML avulso de demonstração só inclui a revisão básica.
- A revisão não faz chamada a API de IA. Só variações limitadas de ortografia, pontuação e termos equivalentes são aceitas do Qwen3. O app descarta respostas que falham na comparação de palavras, sinais, valores e unidades. Confira o sentido, o contexto das negações e o lado indicado com o original. Uma resposta aprovada ainda pode estar errada. Revise antes de anexar, copiar e colar.

## 2. Limites importantes para o internato

**Nunca transcreva identificadores.** Use rótulos genéricos. Não inclua nome, iniciais identificáveis, documentos, datas de nascimento, números de registro ou combinações de detalhes que permitam reconhecer a pessoa. Até uma narrativa sem nome pode identificar um caso raro. Nunca cole um laudo completo com cabeçalho. Revise todas as unidades, resultados e o prontuário de destino com o responsável.

O GitHub [desaconselha transações sensíveis no Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https). No Evolui, o Pages entrega os arquivos estáticos. O navegador envia a autenticação e as notas diretamente ao Supabase por HTTPS e recebe os avisos por WSS. Mesmo assim, outros sites sob o mesmo domínio de usuário do Pages compartilham a origem do navegador. Mantenha somente código confiável nessa origem. Prefira domínio exclusivo e infraestrutura aprovada pela instituição para uso assistencial. Antes dessa validação, trabalhe somente com exemplos fictícios. O aplicativo não certifica conformidade institucional ou legal.

**Quem vê o quê**

| Informação | Acesso | Duração |
| --- | --- | --- |
| Roteiros guiados e máscaras adicionais em branco | Incluídos no aplicativo e na demonstração | Disponíveis offline após a primeira carga |
| Perfil, preferências e máscaras pessoais | Só a própria conta | Até alteração ou exclusão |
| Rascunho e exames anexados | Só a própria conta | Exclusão manual ou até 24 horas desde a criação |
| Campos de exame ainda soltos | Só a tela atual | Até anexar, limpar, sair da tela ou expirar |
| Modelos iniciais e duplicados | Privados por padrão | Permanentes |
| Modelos novos ou importados | Por padrão, todas as contas autenticadas podem ler a cópia publicada | Até retirada pelo autor |
| JSON | Arquivo sob controle de quem exportou | Não é apagado pelo app |

“Turma” significa **todas as contas autenticadas no projeto**, sem lista prévia de e-mails. O modo público do GitHub não abre o banco para visitantes. Se quiser limitar a turma nominalmente, restrinja o cadastro no Supabase Auth e convide os internos autorizados. Nesse modo, adapte a etapa “Criar conta” do aviso aos colegas. Ninguém da turma consegue editar o original de outro usuário. Retirar a publicação não apaga cópias, downloads ou conteúdo já usado por outro interno. Nunca salve informações de atendimento em modelos ou máscaras.

## 3. Login, confirmação e recuperação de senha

### Continuar com o Google

A interface verifica o provedor ao tocar no botão. A configuração precisa ser feita uma vez por quem administra o projeto. O Google autentica a conta e o Supabase autoriza o acesso individual. Esse caminho não precisa de SMTP para a entrada.

1. Em [Google Auth Platform](https://console.cloud.google.com/auth/overview), selecione um projeto exclusivo para o Evolui. Configure nome, e-mail de suporte, público e contato. Peça somente os escopos de identidade, e-mail e perfil. Se o público estiver em teste, confira os usuários permitidos.
2. Crie um cliente OAuth de aplicativo Web em [Clients](https://console.cloud.google.com/auth/clients). Use a origem de JavaScript `https://prepmedinsana.github.io` e o retorno autorizado `https://ldmguexwisdcjgdkdgbn.supabase.co/auth/v1/callback`.
3. No [Supabase do Evolui](https://supabase.com/dashboard/project/ldmguexwisdcjgdkdgbn/auth/providers), abra Google, habilite o provedor e salve o ID e o segredo do cliente. O segredo pertence apenas ao painel. Nunca o coloque no repositório, em uma variável VITE ou em uma conversa.
4. Confira o endereço do Pages em **Site URL** e **Redirect URLs** abaixo. Em uma janela privada, selecione **Continuar com o Google**. Conclua na mesma aba. O app usa PKCE e abre a escolha de conta. Teste em dois dispositivos com uma nota fictícia. Em computador compartilhado, deixe a opção de persistência desmarcada e feche a janela privada ao terminar.
5. A entrada com Google não restringe a turma a uma lista de convidados. Se houver exigência de acesso exclusivo ao grupo, restrinja os cadastros no projeto antes de lançar ao público. Consulte a [integração oficial](https://supabase.com/docs/guides/auth/social-login/auth-google).

### E-mail e senha

1. Em **Authentication → URL Configuration**, defina **Site URL** como `https://prepmedinsana.github.io/evolui/`. Inclua a mesma URL em **Redirect URLs**, com a barra final. Se testar localmente, acrescente `http://localhost:5173/` e `http://localhost:4173/`. Se o repositório ou domínio mudar, ajuste também os links deste guia e da mensagem.
2. Em **Authentication → Sign In / Providers → Email**, habilite e-mail e senha, mantenha a verificação de e-mail e escolha uma senha mínima de 8 caracteres ou mais. Permita cadastro se desejar o fluxo de criação pelo app.
3. Em **Authentication → Emails → SMTP Settings**, configure um remetente institucional ou outro serviço autorizado. Informe host, porta, remetente validado e credenciais somente no painel do Supabase. O envio padrão é restrito aos membros da equipe do projeto, inclusive na recuperação de senha. Não convide internos para a equipe administrativa como solução para esse limite.
4. Teste o cadastro e **Esqueci minha senha** com uma conta de teste fora da equipe. O link de recuperação deve trazer a tela **Definir nova senha**. Abra o link completo no navegador. A autenticação limpa o fragmento da URL assim que recebe a sessão. Não encaminhe esses links a terceiros.

Documentação oficial de [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls) e [chaves publicáveis](https://supabase.com/docs/guides/api/api-keys).

## 4. Publicação no GitHub Pages

### Primeira publicação com o ZIP de código

Se o repositório ainda não existe, instale Node.js 24, Git e GitHub CLI. Extraia o ZIP completo, inclusive os arquivos ocultos, e abra o terminal na pasta que contém `package.json`. Entre no GitHub como **PrepMedInsana** com permissão de gravar workflows.

```sh
gh auth login --hostname github.com --git-protocol https --web --scopes workflow
npm ci
npm test
npm run build
npm run publicar
```

O último comando é para o **primeiro envio a um repositório novo**. O script verifica a conta e usa apenas os arquivos do projeto. Cria o repositório público `PrepMedInsana/evolui`, envia `main`, solicita Pages no modo Actions e inicia o workflow. Não sobrescreve repositórios existentes. Se o GitHub ainda não enxergar a configuração, abra **Settings → Pages**, escolha **GitHub Actions** em **Source**, depois use **Actions → Publicar Evolui no GitHub Pages → Run workflow** na branch `main`. Confirme o sinal verde do último deploy. A publicação contém só `dist/`.

Para um repositório vazio já criado em [GitHub](https://github.com/new), faça o primeiro envio manual a partir do ZIP extraído, sem executar `npm run publicar`.

```sh
git init -b main
git add .github .env.example .gitignore index.html package.json package-lock.json public scripts src supabase tests tsconfig.json vite.config.ts README.md WhatsApp.txt
git commit -m "Primeira versão do Evolui"
git remote add origin https://github.com/PrepMedInsana/evolui.git
git push -u origin main
```

Selecione **Settings → Pages → Source → GitHub Actions** e rode o workflow acima. Se a branch já tiver arquivos, use um clone normal e preserve o histórico. Para publicar atualizações use um novo commit na branch `main`.

### Variáveis e caminho base

Para usar outro projeto dedicado, cole o conteúdo integral de `supabase/Evolui.sql` no SQL Editor do novo projeto, como postgres. Instale em banco limpo, sem tabelas homônimas ou políticas antigas. Troque **os dois valores públicos** de `.env.example` e crie uma cópia `.env.local` para desenvolvimento. Não versione a cópia local. No GitHub, use **Settings → Secrets and variables → Actions → Variables → New repository variable**.

| Nome | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | URL do novo projeto, sem barra final, como `https://REFERENCIA.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Chave de cliente `sb_publishable_…` em Settings → API Keys |

Nunca informe chaves administrativas, senhas de banco ou SMTP no código, no Git ou em variáveis VITE. O build valida o prefixo público. Rode o workflow novamente sempre que alterar uma variável.

O arquivo `vite.config.ts` calcula a base por `GITHUB_REPOSITORY`. Para este repositório é `/evolui/`. Para desenvolvimento ou repositório de domínio raiz é `/`. O manifesto, o escopo, o início e o fallback de navegação acompanham a base. Para uma publicação manual no subdiretório, defina `VITE_BASE_PATH=/evolui/` em `.env.local` antes de compilar. Não abra diretamente o index.html de produção em file://. A PWA requer HTTPS ou localhost.

Consulte [Vite no GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages), [workflows Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) e [vite-plugin-pwa](https://vite-pwa-org.netlify.app/guide/).

## 5. Teste prático em dois aparelhos

Use somente texto fictício.

1. Entre com **a mesma conta A** no celular e no PC. No PC compartilhado, deixe **Manter conectado** desmarcado. No avatar, ajuste nome e especialidade. No primeiro acesso a conta recebe oito modelos privados e seis máscaras editáveis.
2. No celular, abra **Agora → Novo rascunho**. Toque no lápis e use “Caso 1”. Digite “TESTE A”. Aguarde **Sincronizado**. No PC, abra a nota correspondente. Se necessário, clique no indicador e em **Sincronizar agora**.
3. Preencha um valor fictício em **Exames**. Revise e anexe ao caso correto. Confirme o mesmo texto no outro aparelho. As linhas sem dados são omitidas e as unidades devem ser transcritas. Em máscaras próprias, use uma linha por item, como `Hb {{Hemoglobina}}`. Frases fixas também são aceitas.
4. Depois da primeira carga, ative o modo avião. Edite uma nota no celular. O PC ainda deve mostrar o conteúdo anterior. Reconecte o celular, deixe a aba aberta e aguarde a atualização. A conexão Realtime dispara a leitura. Há nova consulta ao retomar a janela, reconectar ou a cada 25 segundos em primeiro plano.
5. Edite a mesma nota offline e online de formas diferentes. Na reconexão, use **Revisar versões** e escolha a versão correta. Não há mesclagem automática de textos divergentes. Uma exclusão já confirmada pelo servidor prevalece sobre uma edição pendente.
6. Em um editor de texto de teste, valide **Copiar texto** antes de testar **Copiar e Apagar**. Se a cópia falhar, a nota permanece. **Desfazer** fica disponível por seis segundos e restaura a nota com um novo ID e o mesmo prazo. Confira a exclusão nos dois dispositivos após sincronizar.
7. Em outra conta B, confirme que nenhum rascunho, preferência ou máscara de A aparece. Um modelo publicado por A deve aparecer em **Modelos → Da turma**. B pode duplicar para editar uma cópia particular. Torne o original privado em A e confira a retirada da publicação em B.
8. Em **Modelos**, exporte em JSON e confira que há somente título, especialidade, categoria e corpo. Importe em outra conta, revise o conteúdo e escolha a visibilidade antes de concluir. A importação aceita até 60 itens e 1 MB por arquivo.
9. No PC, saia pelo avatar ou pelo ícone de saída. Volte à página e confira que o login é solicitado. Limpe a área de transferência e seu histórico. Não use a função de salvar senha no PC compartilhado.

## 6. Persistência, isolamento e expiração

- A interface React usa uma fila por conta. A cópia local é atualizada a cada edição, e o envio espera 520 ms após a digitação. Todos os registros possuem revisão. Atualizações e exclusões conferem a revisão anterior e o proprietário. RLS se aplica independentemente dos filtros do navegador.
- Na conta pessoal, a opção de manter a sessão usa localStorage e uma trava de edição em navegadores compatíveis. No modo compartilhado, sessionStorage conserva a sessão somente na aba, que pode ser restaurada pelo navegador. O armazenamento local não tem criptografia própria. Não use aparelhos sem bloqueio ou computadores não autorizados. Saia explicitamente.
- Os dados não são enviados ao GitHub. O service worker usa apenas arquivos estáticos. Para sincronizar de novo, é preciso que o app esteja aberto e a sessão válida. Na primeira entrada ou após a expiração da sessão, pode ser preciso conectar-se. Não existe garantia de envio em segundo plano com o app fechado. Uma exclusão offline pode ficar pendente até a próxima sincronização ou o vencimento. Se o armazenamento estiver cheio, o app avisa.
- As quatro tabelas pessoais têm RLS. O perfil sinaliza as alterações privadas sem publicar eventos de exclusão de rascunhos no Realtime. A tabela shared_templates mantém a projeção compartilhada, sem e-mail ou user_id. Apenas o autor pode gravar nela a projeção do seu próprio modelo. A chave de sessão nunca é usada como critério de propriedade no lugar de auth.uid().
- O servidor restringe a validade no INSERT e impede renovação em UPDATE. O RLS oculta a nota vencida e o Cron apaga as linhas vencidas a cada minuto. O recibo técnico sem texto bloqueia uma segunda inserção após falha de rede e expira no mesmo prazo. Uma aba suspensa limpa a cópia ao retomar ou abrir. Um app fechado não pode apagar bytes no aparelho no instante exato. O prazo não controla histórico do sistema, área de transferência, cópias de segurança do provedor ou textos já colados.
- Para conferir o Cron no SQL Editor, execute a consulta a seguir. O teste em `supabase/verify.sql` cria dois usuários fictícios dentro de uma transação e faz ROLLBACK. Rode o arquivo inteiro em ambiente de teste.

```sql
select j.jobname, j.active, j.schedule, d.status, d.end_time
from cron.job j left join cron.job_run_details d on d.jobid=j.jobid
where j.jobname='evolui-ttl-24h' order by d.end_time desc limit 5;
```

Fontes técnicas de [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Realtime](https://supabase.com/docs/guides/realtime/postgres-changes) e [Cron](https://supabase.com/docs/guides/cron/quickstart).

## 7. Desenvolvimento e testes

```sh
npm ci
npm run dev
```

Para testar a compilação e o fluxo offline, pare o servidor de desenvolvimento e execute os comandos abaixo.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:ui
npm run preview
```

Para incluir uma inferência offline real, defina a variável `EVOLUI_QWEN_FILE` com o caminho do GGUF oficial antes de executar `npm run test:ui`. Sem essa variável, o teste de revisão cobre as regras, o controle de privacidade, o dicionário e a rejeição de arquivo inválido, sem baixar o modelo.

O teste de navegador inicia seu próprio servidor. Usa dois contextos reais de Chromium e uma API de teste, sem envio de e-mails. O teste de banco local usa PostgreSQL via PGlite com simulação da identidade Supabase. Cron e publicação são verificados no painel do projeto real. Para a demonstração em arquivo único, execute `npm run demo` e abra `.demo/Evolui-Demo.html`. A versão HTML avulsa não inclui leitor nem login. A demonstração no Pages inclui o leitor. O teste de interface usa um retorno Google simulado e documentos fictícios gerados em memória para verificar foto, recorte, PDFs e revisão sem conexão.

## 8. Estrutura completa dos fontes

```text
evolui/
  .env.example                 URL e chave pública de cliente
  .github/workflows/deploy.yml build, testes e publicação no Pages
  .gitignore
  index.html
  package.json
  package-lock.json
  tsconfig.json
  vite.config.ts               base, CSP, manifesto e cache
  public/
    logo.svg
    icon-192.png
    icon-512.png
    maskable-512.png
    apple-touch-icon.png
    Inter-LICENSE.txt
    Lucide-LICENSE.txt
  scripts/
    publish.mjs                primeira publicação via GitHub CLI
  src/
    main.tsx                   sessão, retorno de e-mail e bloqueio de abas
    App.tsx                    layout, navegação, perfil, atalhos e desfazer
    style.css                  Tailwind e estilos responsivos
    components/
      UI.tsx                   componentes acessíveis e cópia
    lib/
      client.ts                cliente Supabase e chamadas da API
      clinical.ts              roteiros guiados, máscaras adicionais e formatação
      domain.ts                tipos, transcrição e JSON
      privacy.ts               triagem local de identificadores
      qwen.ts                  verificação do arquivo e inferência local
      review.ts                dicionário, reconhecimento laboratorial e validação de texto
      reader.ts                renderização de páginas e OCR local
      transcription.ts         seleção, triagem e formatação de texto
      starter.ts               modelos, máscaras e dados fictícios
      sync.ts                  fila, revisão e expiração
      useWorkspace.ts          persistência, reconexão e Realtime
    pages/
      Login.tsx
      Agora.tsx
      Models.tsx
      Exams.tsx
      Scanner.tsx
      Review.tsx
  supabase/
    Evolui.sql                 instalação completa
    verify.sql                 verificação reversível das políticas
  tests/
    browser.mjs
    clinical.test.mjs
    database.test.mjs
    demo.mjs
    reader.mjs
    reader.test.mjs
    review.mjs
    review.test.mjs
    sync.test.mjs
  README.md
  WhatsApp.txt
```

O build gera o arquivo `dist/manifest.webmanifest`, o service worker e os arquivos estáticos. A configuração da PWA fica em um único lugar. Os itens pessoais de `starter.ts` são copiados uma vez, na criação do perfil. Para incluir roteiros e máscaras adicionais em todas as contas, edite `clinical.ts`. Os títulos e a ordem dos campos permitem reabrir um rascunho como formulário. Preserve o formato durante o prazo de rascunhos ativos. Para outra ferramenta, como uma calculadora, mantenha a lógica independente em `src/lib` e a interface em `src/pages`.
