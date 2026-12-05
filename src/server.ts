import dotenv from 'dotenv';
import { app } from './app';

dotenv.config();

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`🔥 Servidor rodando em http://localhost:${PORT}`);
    console.log(`Healthcheck disponível em: http://localhost:${PORT}/health`);
    console.log(`Documentação Swagger da API disponível em: http://localhost:${PORT}/api-docs`);
});