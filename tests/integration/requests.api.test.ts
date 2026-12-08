import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StorageProvider } from '../../src/infrastructure/storage/storage.provider';
import { env } from '../../src/shared/config/env';

let mongoServer: MongoMemoryServer;
let app: ReturnType<typeof import('../../src/app').createApp>;

const PDF_BUFFER = Buffer.from('%PDF-1.4\n%valid-test-pdf');

const mockStorageProvider: StorageProvider = {
  providerName: 's3',
  upload: vi.fn(async (file) => ({ key: file.key, provider: 's3' as const })),
  delete: vi.fn(async () => undefined),
  getSignedUrl: vi.fn(async (key) => `https://mock-s3.local/${key}?signed=1`),
};

describe('API Integration - Solicitações, Documentos e Auth Admin (Storage mockado)', () => {
  beforeAll(async () => {
    // Configura hash de senha real para o admin de teste
    env.ADMIN_EMAIL = 'admin@escoramento.com';
    env.ADMIN_PASSWORD_HASH = await bcrypt.hash('Admin@123', 4);

    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    const { createApp } = await import('../../src/app');
    app = createApp({ storageProvider: mockStorageProvider });
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  async function loginAdmin(): Promise<string> {
    const res = await request(app).post('/api/admin/auth/login').send({
      email: 'admin@escoramento.com',
      password: 'Admin@123',
    });
    expect(res.status).toBe(200);
    return res.body.token as string;
  }

  it('cria solicitação pública com documento PDF válido e consulta status com token', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .field('customerName', 'João Silva')
      .field('customerEmail', 'joao@empresa.com')
      .field('customerPhone', '11999998888')
      .field('description', 'Necessito de escoramento metálico para laje de 200m2.')
      .attach('documents', PDF_BUFFER, {
        filename: 'planta.pdf',
        contentType: 'application/pdf',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.request.status).toBe('PENDING');
    expect(createRes.body.request.protocolCode).toMatch(/^ESC-\d{4}-[A-F0-9]+$/);
    expect(createRes.body.lookupToken).toBeTruthy();
    expect(createRes.body.documents).toHaveLength(1);
    expect(mockStorageProvider.upload).toHaveBeenCalledTimes(1);

    const { protocolCode } = createRes.body.request;
    const { lookupToken } = createRes.body;

    // Consulta com token válido
    const statusOk = await request(app)
      .post(`/api/requests/${protocolCode}/status`)
      .send({ token: lookupToken });

    expect(statusOk.status).toBe(200);
    expect(statusOk.body.status).toBe('PENDING');
    expect(statusOk.body.customerEmail).toBeUndefined();

    // Consulta com token inválido
    const statusInvalid = await request(app)
      .post(`/api/requests/${protocolCode}/status`)
      .send({ token: 'token-completamente-invalido-12345' });

    expect(statusInvalid.status).toBe(401);
  });

  it('rejeita criação com dados inválidos ou arquivo fora dos tipos permitidos', async () => {
    const badDataRes = await request(app).post('/api/requests').send({
      customerName: 'A',
      customerEmail: 'invalido',
      customerPhone: '12',
      description: 'curta',
    });
    expect(badDataRes.status).toBe(400);

    const badFileRes = await request(app)
      .post('/api/requests')
      .field('customerName', 'Maria Souza')
      .field('customerEmail', 'maria@empresa.com')
      .field('customerPhone', '11988887777')
      .field('description', 'Solicitação de torres de escoramento para obra comercial.')
      .attach('documents', Buffer.from('script malicioso'), {
        filename: 'malicioso.pdf',
        contentType: 'application/pdf',
      });

    expect(badFileRes.status).toBe(400);
    expect(badFileRes.body.error.code).toBe('INVALID_FILE');
  });

  it('impede acesso administrativo sem autenticação', async () => {
    const res = await request(app).get('/api/admin/requests');
    expect(res.status).toBe(401);
  });

  it('lista com paginação, filtra por status, edita e valida transições de status', async () => {
    // Cria 3 solicitações
    const createdIds: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const res = await request(app).post('/api/requests').send({
        customerName: `Cliente ${i}`,
        customerEmail: `cliente${i}@teste.com`,
        customerPhone: '11999990000',
        description: `Descrição detalhada da solicitação número ${i}.`,
      });
      createdIds.push(res.body.request.id);
    }

    const token = await loginAdmin();

    // Paginação: limit=2, page=1
    const page1 = await request(app)
      .get('/api/admin/requests?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    // Transição válida PENDING -> UNDER_REVIEW -> APPROVED
    const toReview = await request(app)
      .patch(`/api/admin/requests/${createdIds[0]}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'UNDER_REVIEW' });
    expect(toReview.status).toBe(200);
    expect(toReview.body.request.status).toBe('UNDER_REVIEW');

    const toApproved = await request(app)
      .patch(`/api/admin/requests/${createdIds[0]}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'APPROVED' });
    expect(toApproved.status).toBe(200);
    expect(toApproved.body.request.status).toBe('APPROVED');

    // Transição inválida APPROVED -> CANCELLED
    const invalidTransition = await request(app)
      .patch(`/api/admin/requests/${createdIds[0]}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'CANCELLED' });
    expect(invalidTransition.status).toBe(422);

    // Filtro por status APPROVED
    const filtered = await request(app)
      .get('/api/admin/requests?status=APPROVED')
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].id).toBe(createdIds[0]);
  });

  it('gera URL assinada e remove documento via admin', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .field('customerName', 'Carlos Lima')
      .field('customerEmail', 'carlos@obra.com')
      .field('customerPhone', '11977776666')
      .field('description', 'Locação de escoras metálicas para galpão industrial.')
      .attach('documents', PDF_BUFFER, {
        filename: 'projeto.pdf',
        contentType: 'application/pdf',
      });

    const requestId = createRes.body.request.id;
    const documentId = createRes.body.documents[0].id;
    const token = await loginAdmin();

    const urlRes = await request(app)
      .get(`/api/admin/requests/${requestId}/documents/${documentId}/url`)
      .set('Authorization', `Bearer ${token}`);
    expect(urlRes.status).toBe(200);
    expect(urlRes.body.url).toContain('https://mock-s3.local/');

    const delRes = await request(app)
      .delete(`/api/admin/requests/${requestId}/documents/${documentId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(mockStorageProvider.delete).toHaveBeenCalledTimes(1);
  });
});
