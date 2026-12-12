const express = require('express');
const router = require('./router');

const app = express();
const PORT = process.env.PORT || 3000;

app.use('/api', router);

// Rota inexistente
app.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Tratamento centralizado de erros
app.use((erro, req, res, next) => {
  const status = erro.status || 500;

  if (status >= 500) {
    console.error(erro);
  }

  res.status(status).json({
    erro: status === 500 ? 'Erro interno do servidor.' : erro.message,
  });
});

app.listen(PORT, (erro) => {
  if (erro) {
    console.error(`Não foi possível iniciar o servidor: ${erro.message}`);
    process.exit(1);
  }
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
