# escoramento-backend

API REST em Node.js, TypeScript e Express para recebimento e gerenciamento de solicitações de locação de equipamentos (Escoramento.com).

## Stack
* **Runtime / Linguagem**: Node.js 20+ (testado em v24) e TypeScript
* **Framework HTTP**: Express
* **Banco de Dados**: MongoDB + Mongoose
* **Validação**: Zod
* **Upload & Storage**: Multer (memória + validação de *magic bytes*) + `StorageProvider` (`MinioStorageProvider`, `S3StorageProvider` via AWS SDK v3 e `LocalStorageProvider`)
* **Autenticação**: JWT (`jsonwebtoken`) + `bcryptjs`
* **Documentação Interativa**: Swagger UI (`/api-docs`)
* **Testes**: Vitest + Supertest + `mongodb-memory-server`

---

# Executando localmente com MinIO

O MinIO é o provedor de armazenamento padrão para desenvolvimento local (`STORAGE_PROVIDER=minio`), oferecendo uma API compatível com AWS S3 sem exigir conta ou credenciais AWS.

### Pré-requisitos
* Node.js 20+
* npm
* Docker
* Docker Compose

### Configuração
1. Clone o repositório e acesse a pasta do backend:
   ```bash
   cd escoramento-backend
   ```
2. Crie o arquivo `.env` a partir do `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Confira as variáveis principais no `.env`:
   * `STORAGE_PROVIDER=minio`
   * `S3_REGION=us-east-1`
   * `S3_BUCKET=escoramento-documents`
   * `S3_ENDPOINT=http://localhost:9000` (se o backend rodar dentro de outro container Docker na mesma rede, use `http://minio:9000`)
   * `S3_ACCESS_KEY=minioadmin`
   * `S3_SECRET_KEY=change-this-local-password`
   * `MINIO_ROOT_USER=minioadmin`
   * `MINIO_ROOT_PASSWORD=change-this-local-password`
   * `MONGODB_URI=mongodb://localhost:27017/escoramento` (ou sua string do MongoDB Atlas)
4. Inicie o MongoDB e o MinIO via Docker Compose.
5. **Inicialização do bucket**: não é necessário criar o bucket manualmente. Na inicialização do backend (e antes do primeiro upload), o `MinioStorageProvider` executa `ensureBucket()` de forma idempotente via `HeadBucketCommand` + `CreateBucketCommand`, garantindo que o bucket `escoramento-documents` exista e permaneça privado.
6. Instale as dependências com `npm install`.
7. Não há migrations manuais; os índices e coleções do Mongoose são criados automaticamente.
8. Inicie o backend em modo desenvolvimento (`npm run dev`).
9. Execute os testes (`npm test`).

### Comandos
```bash
cp .env.example .env

docker compose up -d

npm install

npm run dev
```

Para executar verificações e testes:
```bash
npm run typecheck
npm test
```

> **Credencial administrativa de demonstração**: o `.env.example` configura `admin@escoramento.com` / `Admin@123`. Em produção, gere um novo hash bcrypt e altere `JWT_SECRET`.

### Acesso ao MinIO
* **Console administrativo**: `http://localhost:9001`
* **Endpoint da API S3**: `http://localhost:9000`
* **Usuário**: `minioadmin` (definido por `MINIO_ROOT_USER`)
* **Senha**: `change-this-local-password` (definida por `MINIO_ROOT_PASSWORD`)
* **Bucket padrão**: `escoramento-documents` (privado)

Para visualizar os objetos armazenados e confirmar um upload:
1. Acesse `http://localhost:9001` e faça login com as credenciais acima.
2. No menu lateral, clique em **Object Browser** e selecione o bucket `escoramento-documents`.
3. Os arquivos enviados aparecerão organizados sob o prefixo `requests/<requestId>/<uuid>.<ext>`.
4. Os metadados correspondentes ficam salvos na coleção `documents` do MongoDB.

### Persistência
Os dados do MongoDB e os objetos enviados ao MinIO são preservados entre reinicializações nos volumes Docker `mongodb_data` e `minio_data` definidos em [`docker-compose.yml`](docker-compose.yml).

Para parar os containers mantendo os dados:
```bash
docker compose down
```

Para remover os containers **e apagar todos os dados locais** (atenção: isso remove permanentemente os documentos de teste no MinIO e os registros do MongoDB local):
```bash
docker compose down -v
```

> **Nota sobre a imagem Docker do MinIO**: utiliza-se `cgr.dev/chainguard/minio:latest`, pois as imagens comunitárias gratuitas em `minio/minio` foram descontinuadas no Docker Hub.

---

### Configuração para AWS S3

Para utilizar o AWS S3 real em produção ou homologação:
1. Defina `STORAGE_PROVIDER=s3` no `.env`.
2. Configure `S3_REGION` (ex.: `us-east-1`) e `S3_BUCKET` com o nome do bucket privado na AWS.
3. Deixe `S3_ENDPOINT` vazio para que o AWS SDK v3 utilize o endpoint padrão da AWS automaticamente.
4. **Credenciais seguras e IAM Roles**:
   * Quando executado em EC2, ECS, EKS ou Lambda com **IAM Role** associada, deixe `S3_ACCESS_KEY` e `S3_SECRET_KEY` vazios — o `S3Client` utilizará automaticamente a cadeia padrão de credenciais do AWS SDK.
   * Fora de ambiente AWS com IAM Role, forneça `S3_ACCESS_KEY` e `S3_SECRET_KEY` via variáveis de ambiente (nunca versionadas).
5. **Permissões IAM mínimas necessárias** para o bucket:
   * `s3:PutObject`
   * `s3:GetObject`
   * `s3:DeleteObject`
   * `s3:ListBucket` (opcional, útil para diagnósticos)

> **Status de validação AWS**: a integração `S3StorageProvider` utiliza o `@aws-sdk/client-s3` e `@aws-sdk/s3-request-presigner` oficiais e foi validada via testes unitários com mock do `S3Client` e via integração real contra MinIO (API S3-compatível), mas **não foi executada contra uma conta AWS S3 real** neste ambiente.

---

### Decisões técnicas
* **Por que MinIO no desenvolvimento local**: permite testar localmente todo o fluxo S3 (upload, download, exclusão e URLs pré-assinadas com expiração) em ambiente idêntico ao de produção, sem depender de conta AWS.
* **Abstração `StorageProvider`**: definida em [`src/infrastructure/storage/storage.provider.ts`](src/infrastructure/storage/storage.provider.ts) com os métodos `upload`, `download`, `delete` e `getSignedUrl`. Controllers e services dependem exclusivamente dessa interface; a seleção do provedor ocorre somente em [`src/infrastructure/storage/storage.factory.ts`](src/infrastructure/storage/storage.factory.ts).
* **Reutilização entre `MinioStorageProvider` e `S3StorageProvider`**: ambos estendem [`S3CompatibleStorageProvider`](src/infrastructure/storage/s3-compatible.provider.ts), evitando duplicação de código ao utilizar o mesmo `@aws-sdk/client-s3`.
* **Consistência entre MongoDB e armazenamento**: como não há transação distribuída, o [`DocumentService`](src/modules/documents/document.service.ts) aplica compensação explícita — se o upload ocorrer e a gravação no MongoDB falhar, os objetos enviados são removidos do storage; na exclusão, o objeto é removido do storage antes dos metadados no MongoDB.
* **Diferenças entre MinIO e AWS S3 no projeto**: o MinIO utiliza `forcePathStyle: true`, `S3_ENDPOINT` customizado e criação automática/idempotente de bucket (`autoCreateBucket: true`); o AWS S3 utiliza endpoint padrão da AWS, virtual-hosted-style e assume bucket previamente provisionado via IaC/console.
* **Consulta pública segura e Swagger**: `POST /api/requests/:identifier/status` recebe o `token` no body e compara via SHA-256 + `crypto.timingSafeEqual`. Documentação OpenAPI disponível em `http://localhost:3001/api-docs` e contratos em [`docs/api-contracts.md`](docs/api-contracts.md).

## Build e produção
```bash
npm run build
npm start
```

## Uso de IA e limitações conhecidas
* **Uso de IA**: assistente de código utilizado para estruturação modular, implementação do `MinioStorageProvider`, Docker Compose, testes e documentação; todo o código foi validado via `tsc --noEmit`, `npm run build` e `vitest`.
* **Limitações conhecidas**: autenticação administrativa com operador único via variáveis de ambiente; reconciliação de falhas parciais registrada em log sem fila assíncrona.
