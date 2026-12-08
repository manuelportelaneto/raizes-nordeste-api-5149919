<h1>Raízes do Nordeste API - Projeto Multidisciplinar 2026 (Trilha Back-End)</h1>

API RESTful multicanal (APP, TOTEM, BALCAO, PICKUP, WEB) em arquitetura em camadas (API, Application, Domain, Infrastructure), com controle concorrente de estoque por unidade, autenticação JWT, conformidade LGPD, auditoria (logs_auditoria) e Gateway de Pagamento Mock.

* Repositório Público: https://github.com/manuelportelaneto/raizes-nordeste-api-5149919

<h2> Tecnologia e Requisitos </h2>

* Node.js v22+ e npm
* TypeScript, Express, Zod, JSON Web Token (JWT), Bcryptjs, Swagger UI (swagger-ui-express)
* Prisma ORM + SQLite (banco de dados local em arquivo, sem necessidade de Docker ou servidor externo)

<h2> Como Instalar e Executar (Windows, Linux e macOS) </h2>

<h3>1. Clonar o repositório</h3>

```bash
git clone https://github.com/manuelportelaneto/raizes-nordeste-api-5149919.git
cd raizes-nordeste-api-5149919
```

<h3>2. Instalar dependências</h3>

```bash
npm install
```

<h3>3. Configurar variáveis de ambiente</h3>
Crie o arquivo .env a partir do modelo .env.example:

* Linux / macOS / Git Bash:
```bash
cp .env.example .env
```

* Windows (CMD):
```bash
copy .env.example .env
```

* Windows (PowerShell):
```bash
Copy-Item .env.example .env
```

Variáveis disponíveis no .env:
* PORT: Porta HTTP da API (padrão 3000)
* DATABASE_URL: Caminho do banco SQLite (padrão "file:./dev.db")
* JWT_SECRET: Chave secreta usada para assinar e validar tokens JWT

<h3>4. Criar banco de dados, aplicar migrations e rodar o Seed</h3>

```bash
npx prisma migrate dev
npx prisma generate
npx tsx prisma/seed.ts
```

<h3>5. Iniciar a API</h3>

* Modo desenvolvimento (com recarregamento automático):
```bash
npm run dev
```
* Modo produção (compilado):
```bash
npm run build
npm start
```
<h2>Documentação da API (Swagger/OpenAPI) e Healthcheck</h2>

Com o servidor rodando localmente:
* Healthcheck: http://localhost:3000/health
* Swagger UI (local): http://localhost:3000/api-docs (suporta autenticação via botão Authorize com Bearer JWT)

<h2>Como Executar os Testes (Coleção Postman)</h2>

A coleção reproduzível com 16 cenários (positivos e negativos) está versionada em:

* postman/raizes-nordeste-collection.json

<h3>Credenciais iniciais criadas pelo Seed</h3>

* Admin: admin@raizes.com / admin123
* Atendente: atendente@raizes.com / atendente123
* Cliente: cliente@raizes.com / cliente123

<h3>Ordem sugerida de execução no Postman (os scripts de Post-response preenchem automaticamente tokens e IDs):</h3>

  1. Pasta 01 - Auth e LGPD: rodar T01 e T02 (preenchem tokenCliente e tokenAdmin), depois T03.
  2. Pasta 02 - Catalogo e Estoque: rodar T04 e T05 (capturam os IDs das unidades Recife/Olinda e do Cuscuz).
  3. Pasta 03 - Pedidos e Pagamentos Mock: rodar T06 -> T07 -> T08 -> T09 -> T10 em sequência.
  4. Pasta 04 - Cenarios Negativos e Erros: rodar T11 -> T16 em qualquer ordem (401, 403, 400, 404, 409).

<h2>Estrutura de Pastas</h2>

```text
raizes-nordeste-api-5149919/
├── prisma/                     # Configuração e migrations do Prisma
│   └── schema.prisma
│   └── seed.ts                 # Script inicial do banco
├── postman/                    # Arquivos da coleção de testes
│   └── raizes-nordeste-collection.json
├── src/
│   ├── api/
│   │   ├── controllers/        # Handlers das requisições
│   │   ├── middlewares/        # Middlewares (auth, validação, logs)
│   │   ├── routes/             # Definição das rotas
│   │   └── docs/               # Documentação da API (Swagger)
│   ├── infrastructure/         # Infraestrutura da aplicação
│   │   └── database/prisma.ts  # Cliente Prisma e configurações
│   ├── app.ts                  # Configuração do Express
│   └── server.ts               # Inicialização do servidor
├── .env.example                # Template das variáveis de ambiente
├── package.json
├── tsconfig.json
└── README.md                   # Este arquivo
```
