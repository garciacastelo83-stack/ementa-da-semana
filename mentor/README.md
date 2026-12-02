# MENTOR IA — Aprende. Compreende. Domina.

Aplicação móvel de aprendizagem (Android, preparada para iOS) para uso pessoal e familiar.
Filosofia: **COMPREENDER → RELACIONAR → MEMORIZAR → EXPLICAR → APLICAR → DOMINAR.**

## Estrutura

```
mentor/
  web/        Aplicação (interface, motor de análise, avaliação, revisão) — corre dentro do APK, sem Internet
  android/    Projecto Android nativo (WebView + ponte para voz, ditado, câmara, ficheiros)
  backend/    Servidor FastAPI (IA, documentos, pesquisa, dados Supabase) + migrações SQL + testes
  .github-workflow/mentor.yml   → copiar para .github/workflows/ do repositório
```

## Decisões técnicas (e porquê)

1. **Flutter → Android nativo com interface web local.** O ambiente de desenvolvimento não tinha acesso aos servidores do Flutter e do Android SDK, por isso não era possível compilar nem testar código Flutter. Optou-se pela mesma arquitectura já usada com sucesso nas outras apps da família (compiladas no GitHub Actions): uma actividade Android nativa que carrega a interface a partir dos ficheiros do próprio APK. Vantagens: funciona offline, foi testada de ponta a ponta, e a mesma pasta `web/` serve para iOS (contentor WKWebView) ou como PWA. Uma migração futura para Flutter pode reutilizar o backend, a base de dados e toda a lógica pedagógica.
2. **Local primeiro.** Documentos, análise, resumos, mapas, flashcards, avaliação, áudio, vídeo e progresso funcionam no telemóvel, sem Internet e sem enviar ficheiros para fora.
3. **IA só no servidor.** Nenhuma chave de API existe na app. O servidor usa uma camada de fornecedores substituível (`AI_PROVIDER=openai | openai_compatible | anthropic`).
4. **Não inventar.** O motor local é extractivo: cada frase, definição e exemplo vem do documento, com referência (página, diapositivo, parágrafo). O servidor descarta referências e fontes que não existam no material.
5. **Domínio por evidências.** O índice de domínio só sobe com respostas certas, aplicação e explicações no Modo Mestre; o tempo de utilização não conta. Cópia literal do documento é detectada e não conta como domínio.

## O que está implementado

| Área | Estado |
|---|---|
| Navegação (Início, Biblioteca, Nova Aula, Progresso, Perfil), modo claro/escuro, tamanho de texto | Funcional |
| Importação PDF (com OCR para digitalizados), Word, PowerPoint (incl. notas), fotografias (OCR português), texto, ditado, links, pesquisa (Wikipédia; com servidor: Wikipédia + OpenAlex) | Funcional |
| Motor de análise: tipo de documento, secções, definições, palavras-chave, fórmulas, exemplos, relações, objectivos, lacunas, referências | Funcional (13 testes) |
| Resumos em 3 níveis + exportação PDF; resumo redigido por IA (servidor) | Funcional |
| Mapa mental interactivo (zoom, arrastar, expandir/recolher, editar, exportar PNG/PDF) | Funcional |
| Laboratório de conceitos (8 campos) + flashcards com 5 estados e repetição espaçada | Funcional |
| Professor IA (texto e voz); sem servidor responde com excertos do documento | Funcional |
| Aulas áudio (voz pt-PT do telemóvel, velocidade, capítulos, guardar WAV) | Funcional |
| Videoaulas (diapositivos animados, narração, legendas, capítulos, ecrã inteiro) | Funcional na app; exportação MP4 depende de serviço externo |
| Avaliação (escolha múltipla, V/F, correspondência, espaços, abertas; 5 níveis; feedback completo); exercícios práticos e estudos de caso por IA | Funcional |
| Modo Mestre com avaliação local e científica (IA) | Funcional |
| Índice de domínio, revisão SM-2, calendário, conceitos a esquecer, painel de progresso, objectivos | Funcional |
| Perfis familiares, PIN, controlo parental, consentimento, isolamento de dados, cópia de segurança, eliminação de dados | Funcional (local) |
| Backend FastAPI: 19 endpoints, OpenAPI em `/docs`, validação, limites, protecção SSRF e de uploads | Funcional (21 testes) |
| Base de dados Supabase: 22 tabelas, índices, RLS por perfil, armazenamento privado, retenção | SQL validado; por aplicar num projecto Supabase |

## Compilar o APK

O workflow `mentor.yml` corre os testes e compila no GitHub Actions:
- **APK de desenvolvimento** (`-dev.apk`) — sempre; instala-se directamente.
- **APK de produção e AAB** — só depois de criar a chave de assinatura e guardá-la nos segredos do repositório:
  `MENTOR_KEYSTORE_BASE64`, `MENTOR_KEYSTORE_PASSWORD`, `MENTOR_KEY_ALIAS`.

```bash
keytool -genkeypair -v -keystore mentor-upload.keystore -alias mentor -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 mentor-upload.keystore   # colar em MENTOR_KEYSTORE_BASE64
```

## Pôr o servidor a funcionar (opcional, para as funções de IA)

```bash
cd backend
cp .env.example .env        # preencher FAMILY_ACCESS_CODE e OPENAI_API_KEY (ou outro fornecedor)
docker build -t mentor-ia . && docker run --env-file .env -p 8000:8000 mentor-ia
```
Depois, na app: **Perfil › Servidor e IA** → endereço `https://…` e o código de acesso da família.
Para guardar dados na nuvem: criar um projecto Supabase e executar `supabase/migrations/0001_mentor_schema.sql`.

## Testes

```bash
node web/tests/engine.test.js          # motor de análise, avaliação, domínio, SM-2
cd backend && python -m pytest -q      # API, autenticação, permissões, uploads, IA (simulada)
```
Os testes de interface (Chrome, ecrãs 320 px, 390 px e 900 px; Word, PowerPoint, PDF e OCR reais) foram executados durante o desenvolvimento.

## Credenciais e serviços externos necessários

| Para | Precisa de |
|---|---|
| APK de desenvolvimento | Nada |
| APK de produção / Google Play | Chave de assinatura nos segredos do GitHub; conta Google Play Console |
| Professor IA, Modo Mestre científico, exercícios por IA | Servidor + chave OpenAI (ou Anthropic/compatível) |
| Contas na nuvem, sincronização | Projecto Supabase (URL, anon key, JWT secret) |
| Videoaulas em MP4 | Serviço de geração audiovisual (por escolher) |
| iOS | Mac com Xcode e conta Apple Developer |
