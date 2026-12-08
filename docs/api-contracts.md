# Contratos da API REST — `escoramento-backend`

Base URL padrão em desenvolvimento: `http://localhost:3001`

Todas as respostas de erro seguem o formato:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Descrição legível do erro",
    "details": []
  }
}
```

---

## 1. Healthcheck

### `GET /health`
* **Autenticação**: Pública
* **Sucesso (`200`)**: `{ "status": "ok", "database": "connected", "timestamp": "..." }`
* **Degradado (`503`)**: `{ "status": "degraded", "database": "disconnected", "timestamp": "..." }`

---

## 2. Área Pública

### `POST /api/requests`
Cria uma nova solicitação com status inicial `PENDING` e até 5 documentos anexos.
* **Autenticação**: Pública
* **Content-Type**: `multipart/form-data` (ou `application/json` sem arquivos)
* **Campos**:
  * `customerName` (string, 2..120)
  * `customerEmail` (string, email)
  * `customerPhone` (string, 8..30)
  * `description` (string, 10..3000)
  * `documents` (até 5 arquivos: PDF, PNG ou JPEG; máx. 10 MB cada; validados por extensão, MIME e *magic bytes*)
* **Sucesso (`201`)**:
  ```json
  {
    "request": {
      "id": "...",
      "protocolCode": "ESC-2026-A1B2C3D4",
      "customerName": "João Silva",
      "customerEmail": "joao@empresa.com",
      "customerPhone": "11999998888",
      "description": "...",
      "status": "PENDING",
      "allowedNextStatuses": ["UNDER_REVIEW", "CANCELLED"],
      "createdAt": "...",
      "updatedAt": "..."
    },
    "lookupToken": "token-aleatorio-exibido-uma-unica-vez",
    "documents": []
  }
  ```
* **Erros**: `400` (`VALIDATION_ERROR`, `INVALID_FILE`, `FILE_LIMIT_EXCEEDED`), `502` (`STORAGE_ERROR`).

### `POST /api/requests/:identifier/status`
Consulta o status da solicitação usando `protocolCode` (ou `_id`) + token de consulta.
* **Autenticação**: Pública + `token` no corpo
* **Parâmetros**: `:identifier` (`protocolCode` ou `ObjectId`)
* **Corpo (`application/json`)**: `{ "token": "..." }`
* **Sucesso (`200`)**:
  ```json
  {
    "id": "...",
    "protocolCode": "ESC-2026-A1B2C3D4",
    "status": "PENDING",
    "createdAt": "...",
    "updatedAt": "..."
  }
  ```
* **Erros**: `400` (`VALIDATION_ERROR`), `401` (`UNAUTHORIZED` — token inválido), `404` (`NOT_FOUND`).

---

## 3. Autenticação Administrativa

### `POST /api/admin/auth/login`
* **Autenticação**: Pública
* **Corpo (`application/json`)**: `{ "email": "...", "password": "..." }`
* **Sucesso (`200`)**: `{ "token": "<jwt>", "expiresIn": "8h", "admin": { "email": "...", "role": "ADMIN" } }`
* **Erros**: `400` (`VALIDATION_ERROR`), `401` (`UNAUTHORIZED`).

### `GET /api/admin/auth/me`
* **Autenticação**: `Authorization: Bearer <jwt>`
* **Sucesso (`200`)**: `{ "admin": { "email": "...", "role": "ADMIN" } }`
* **Erros**: `401` (`UNAUTHORIZED`).

---

## 4. Área Administrativa (todas exigem `Authorization: Bearer <jwt>`)

### `GET /api/admin/requests`
* **Query**: `page` (default `1`), `limit` (default `10`, máx `50`), `status` (`PENDING` | `UNDER_REVIEW` | `APPROVED` | `CANCELLED`, opcional)
* **Sucesso (`200`)**: `{ "items": [...], "meta": { "page": 1, "limit": 10, "total": 25, "totalPages": 3 } }`

### `GET /api/admin/requests/:id`
* **Sucesso (`200`)**: `{ "request": { ... }, "documents": [ ... ] }`
* **Erros**: `400`, `401`, `404`.

### `PATCH /api/admin/requests/:id`
* **Corpo**: `{ "customerName"?, "customerEmail"?, "customerPhone"?, "description"? }` (ao menos 1 campo)
* **Sucesso (`200`)**: `{ "request": { ... } }`
* **Erros**: `400`, `401`, `404`.

### `PATCH /api/admin/requests/:id/status`
* **Corpo**: `{ "status": "UNDER_REVIEW" | "APPROVED" | "CANCELLED" }`
* **Sucesso (`200`)**: `{ "request": { ... } }`
* **Erros**: `400`, `401`, `404`, `422` (`INVALID_STATUS_TRANSITION`).

### `POST /api/admin/requests/:id/documents`
* **Content-Type**: `multipart/form-data` (campo `documents`, respeitando total de 5 arquivos na solicitação)
* **Sucesso (`201`)**: `{ "documents": [ ... ] }`
* **Erros**: `400` (`VALIDATION_ERROR`, `INVALID_FILE`, `FILE_LIMIT_EXCEEDED`), `401`, `404`, `502`.

### `DELETE /api/admin/requests/:id/documents/:documentId`
* **Sucesso (`200`)**: `{ "message": "Documento removido com sucesso." }`
* **Erros**: `400`, `401`, `404`, `502`.

### `GET /api/admin/requests/:id/documents/:documentId/url`
* **Sucesso (`200`)**: `{ "url": "https://...", "expiresInSeconds": 300, "originalName": "...", "mimeType": "..." }`
* **Erros**: `400`, `401`, `404`, `502`.
