import { createApp } from './app';
import { connectToDatabase, disconnectFromDatabase } from './infrastructure/database/mongodb';
import { MinioStorageProvider } from './infrastructure/storage/minio-storage.provider';
import { createStorageProvider } from './infrastructure/storage/storage.factory';
import { env } from './shared/config/env';

async function bootstrap(): Promise<void> {
  await connectToDatabase(env.MONGODB_URI);
  console.log('Conectado ao MongoDB');

  const storageProvider = createStorageProvider();
  if (storageProvider instanceof MinioStorageProvider) {
    await storageProvider.ensureBucket();
    console.log(`Storage MinIO pronto (bucket: ${env.S3_BUCKET})`);
  }

  const app = createApp({ storageProvider });
  const server = app.listen(env.PORT, () => {
    console.log(`API escoramento-backend rodando em http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Recebido ${signal}, encerrando servidor...`);
    server.close(async () => {
      await disconnectFromDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  console.error('Falha ao iniciar servidor:', error);
  process.exit(1);
});
