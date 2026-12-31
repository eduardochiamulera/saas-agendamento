# Horário · SaaS de agendamento

Angular 21 e Vercel Functions em TypeScript. Use Node 24 e npm ci. Execute npm run check, npm test -- --watch=false e npm run build. npm start serve apenas a interface. Use vercel dev para a API com credenciais locais descartáveis.

[Memória](docs/memoria.md) · [Protótipos](docs/prototypes/README.md) · [Fluxo de revisão](AGENTS.md)

## Infraestrutura

Dois projetos Neon em São Paulo. Cada integração fornece DATABASE_URL para um único ambiente. Execute docs/preview.sql apenas em agenda-preview e docs/production.sql apenas em agenda-production. O marcador não é sobrescrito ao repetir o script. Confira a saída antes de liberar.

POST /api/qa recebe JSON com user e password. Os segredos sensíveis QA_USER e QA_PASSWORD são independentes. A conta técnica só verifica o ambiente. Não dá acesso aos dados de clientes ou sessão administrativa. Para rotacionar, gerar novos valores aleatórios, atualizar o ambiente correspondente na Vercel e no cofre do executor de QA e refazer o deploy. Nunca exportar para Angular. A proteção adicional do preview exige acesso da equipe Vercel.

A main tem deploy Git automático desligado no vercel.json. Os critérios de aprovação em AGENTS.md são processuais. Exigir proteção da branch e restringir publicação manual na plataforma antes de liberar para operação.
