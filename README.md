# escoramento-backend

API REST em Node.js, TypeScript e Express para recebimento e gerenciamento de solicitações de locação de equipamentos (Escoramento.com).

## Stack
* **Runtime / Linguagem**: Node.js 22+ e TypeScript
* **Framework HTTP**: Express
* **Banco de Dados**: MongoDB + Mongoose
* **Validação**: Zod
* **Upload & Storage**: Multer (memória + validação de *magic bytes*) + `StorageProvider` (`LocalStorageProvider` e `S3StorageProvider` via AWS SDK v3)
* **Autenticação**: JWT (`jsonwebtoken`) + `bcryptjs`
* **Testes**: Vitest + Supertest + `mongodb-memory-server`

## Pré-requisitos
* Node.js 20+ e npm
* Docker e Docker Compose (para subir o MongoDB localmente)

## Instalação
```bash
npm install
cp .env.example .env
```

## Variáveis de ambiente
Veja todas as opções em [`.env.example`](.env.example). Principais variáveis:
* `PORT`: Porta da API (padrão `3001`)
* `CORS_ORIGIN`: Origem permitida para o frontend (padrão `http://localhost:3000`)
* `MONGODB_URI`: String de conexão MongoDB (padrão `mongodb://localhost:27017/escoramento`)
* `STORAGE_PROVIDER`: `local` (desenvolvimento) ou `s3` (AWS S3)
* `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`: Configuração de autenticação administrativa

> **Credencial de demonstração**: o `.env.example` traz configurado o e-mail `admin@escoramento.com` e o hash correspondente à senha `Admin@123`. Em produção, gere um novo hash bcrypt e altere `JWT_SECRET`.

## Como iniciar o MongoDB
```bash
docker compose up -d
```

## Como executar em desenvolvimento
```bash
npm run dev
```
Verifique a saúde da API em `GET http://localhost:3001/health`.

## Como executar testes
```bash
npm run typecheck
npm test
```
* **Testes unitários** (`tests/unit/`): validam regras puras de transição de status (`request.domain.ts`) e assinatura binária/*magic bytes* e limites de arquivos (`file-validator.ts`).
* **Testes de integração da API** (`tests/integration/`): executam a aplicação Express completa contra `mongodb-memory-server` e um `StorageProvider` mockado (simulando S3 sem chamadas externas à AWS).

## Armazenamento: Local vs AWS S3
* **Storage Local (`STORAGE_PROVIDER=local`)**: grava os arquivos em `LOCAL_STORAGE_DIR` (`./uploads`) com chaves UUID e gera URLs temporárias assinadas com HMAC-SHA256 servidas em `/api/documents/local-download`.
* **AWS S3 (`STORAGE_PROVIDER=s3`)**: utiliza `@aws-sdk/client-s3` e `@aws-sdk/s3-request-presigner` com bucket privado e URLs pré-assinadas com expiração configurável (`AWS_S3_SIGNED_URL_EXPIRES_SECONDS=300`). Defina `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID` e `AWS_SECRET_ACCESS_KEY` no `.env`.

## Build e produção
```bash
npm run build
npm start
```

## Documentação da API
Consulte os contratos completos em [`docs/api-contracts.md`](docs/api-contracts.md).

## Decisões técnicas
* **Polyrepo**: Backend e frontend em repositórios independentes, integrados por HTTP/REST documentado.
* **Arquitetura modular**: Módulos `requests`, `documents` e `auth` organizados em `routes → controller → service → repository → model`, com regras de transição centralizadas em `request.domain.ts`.
* **Consulta pública segura**: `POST /api/requests/:identifier/status` recebe o `token` no corpo da requisição (evitando vazamento em logs de URL/query string). O token aleatório é armazenado apenas como hash SHA-256 e comparado com `crypto.timingSafeEqual`.
* **Validação de arquivos**: Verificação de tamanho (10 MB), quantidade (5), extensão, MIME e **magic bytes** (PDF, PNG, JPEG), com chave gerada pela aplicação.
* **Consistência MongoDB ↔ Storage**: Compensação explícita — se a persistência no MongoDB falhar após o upload, os objetos enviados são removidos do storage; na remoção de documento, o objeto é removido do storage antes dos metadados no MongoDB.
* **Feature Flags**: Não implementadas por não haver funcionalidade opcional que justifique a complexidade adicional neste escopo.

## Uso de IA
* Ferramenta utilizada: assistente de código integrado ao ambiente de desenvolvimento.
* Atividades apoiadas: estruturação inicial dos módulos, geração de boilerplate Express/Mongoose/Zod, escrita de testes unitários/integração e documentação.
* Revisão e validação: todo o código foi revisado quanto a tipagem estrita (`tsc --noEmit`), regras de domínio, segurança e testado via `vitest` (`18` testes passando).

## Limitações conhecidas
* Autenticação administrativa baseada em um único operador configurado via variáveis de ambiente (sem cadastro multiusuário).
* A integração com AWS S3 foi implementada com SDK oficial, mas nos testes automatizados foi exercitada com mock de `StorageProvider` (não contra um bucket AWS real neste ambiente).
* Sem fila assíncrona para reconciliação automática de objetos órfãos caso uma compensação de falha falhe; falhas são registradas em log para tratamento manual.
