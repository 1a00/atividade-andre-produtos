const express = require('express');

const router = express.Router();

const URL_API = 'https://dummyjson.com';
const TEMPO_LIMITE_MS = 10000;
const LIMITE_PADRAO = 10;
const LIMITE_MAXIMO = 100;

const CAMPOS_ORDENACAO = ['titulo', 'preco'];
const DIRECOES = ['asc', 'desc'];
const PARAMETROS_LISTAGEM = ['page', 'limit', 'categoria', 'nome', 'ordenarPor', 'ordem'];

// Erro que carrega o status HTTP que deve ser devolvido ao cliente
class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

// ---------- Consumo da API externa ----------

async function consultarApi(caminho) {
  try {
    const response = await fetch(`${URL_API}${caminho}`, {
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new ErroHttp(404, 'Recurso não encontrado.');
      }
      throw new ErroHttp(502, `A API externa respondeu com o status ${response.status}.`);
    }

    return await response.json();
  } catch (erro) {
    if (erro instanceof ErroHttp) {
      throw erro;
    }
    if (erro.name === 'TimeoutError') {
      throw new ErroHttp(504, 'A API externa demorou demais para responder.');
    }
    // Falha de rede ou resposta que não é um JSON válido
    throw new ErroHttp(502, 'Não foi possível obter os dados da API externa.');
  }
}

// Mantém apenas os atributos pedidos, com os nomes em português
function formatarProduto(produto) {
  return {
    id: produto.id,
    titulo: produto.title,
    descricao: produto.description,
    preco: produto.price,
    categoria: produto.category,
    estoque: produto.stock,
    imagem: produto.thumbnail,
  };
}

// ---------- Validação ----------

// Devolve o parâmetro como texto, ou undefined se ele não foi enviado
function lerTexto(query, nome) {
  const valor = query[nome];

  if (valor === undefined) {
    return undefined;
  }
  if (typeof valor !== 'string') {
    throw new ErroHttp(400, `O parâmetro "${nome}" deve ser informado uma única vez.`);
  }
  if (valor.trim() === '') {
    throw new ErroHttp(400, `O parâmetro "${nome}" não pode ser vazio.`);
  }
  return valor.trim();
}

function converterInteiroPositivo(valor, nome) {
  const numero = Number(valor);

  if (!/^\d+$/.test(valor) || !Number.isSafeInteger(numero) || numero < 1) {
    throw new ErroHttp(400, `O parâmetro "${nome}" deve ser um número inteiro maior que zero.`);
  }
  return numero;
}

function validarListagem(query) {
  const desconhecidos = Object.keys(query).filter((p) => !PARAMETROS_LISTAGEM.includes(p));

  if (desconhecidos.length > 0) {
    throw new ErroHttp(
      400,
      `Parâmetro(s) não reconhecido(s): ${desconhecidos.join(', ')}. Use: ${PARAMETROS_LISTAGEM.join(', ')}.`
    );
  }

  const page = converterInteiroPositivo(lerTexto(query, 'page') ?? '1', 'page');
  const limit = converterInteiroPositivo(lerTexto(query, 'limit') ?? String(LIMITE_PADRAO), 'limit');
  const categoria = lerTexto(query, 'categoria')?.toLowerCase();
  const nome = lerTexto(query, 'nome');
  const ordenarPor = lerTexto(query, 'ordenarPor')?.toLowerCase();
  const ordem = lerTexto(query, 'ordem')?.toLowerCase();

  if (limit > LIMITE_MAXIMO) {
    throw new ErroHttp(400, `O parâmetro "limit" não pode ser maior que ${LIMITE_MAXIMO}.`);
  }
  if (ordenarPor && !CAMPOS_ORDENACAO.includes(ordenarPor)) {
    throw new ErroHttp(400, `O parâmetro "ordenarPor" aceita: ${CAMPOS_ORDENACAO.join(', ')}.`);
  }
  if (ordem && !DIRECOES.includes(ordem)) {
    throw new ErroHttp(400, `O parâmetro "ordem" aceita: ${DIRECOES.join(', ')}.`);
  }
  if (ordem && !ordenarPor) {
    throw new ErroHttp(400, 'Para usar "ordem", informe também "ordenarPor".');
  }

  return { page, limit, categoria, nome, ordenarPor, ordem: ordem ?? 'asc' };
}

// ---------- Filtros, ordenação e paginação ----------

async function buscarProdutos(categoria) {
  if (!categoria) {
    // limit=0 faz a DummyJSON devolver todos os produtos
    const dados = await consultarApi('/products?limit=0');
    return dados.products.map(formatarProduto);
  }

  const categorias = await consultarApi('/products/category-list');

  if (!categorias.includes(categoria)) {
    throw new ErroHttp(404, `Categoria "${categoria}" não encontrada. Consulte /api/categorias.`);
  }

  const dados = await consultarApi(`/products/category/${encodeURIComponent(categoria)}?limit=0`);
  return dados.products.map(formatarProduto);
}

function ordenar(produtos, campo, ordem) {
  if (!campo) {
    return produtos;
  }

  const sentido = ordem === 'desc' ? -1 : 1;

  return [...produtos].sort((a, b) => {
    const comparacao = campo === 'preco'
      ? a.preco - b.preco
      : a.titulo.localeCompare(b.titulo);

    return comparacao * sentido;
  });
}

function paginar(produtos, page, limit) {
  const totalItens = produtos.length;
  const totalPaginas = Math.ceil(totalItens / limit);
  const inicio = (page - 1) * limit;

  return {
    metadados: {
      page,
      limit,
      totalItens,
      totalPaginas,
      temPaginaAnterior: page > 1 && totalPaginas > 0,
      temProximaPagina: page < totalPaginas,
    },
    produtos: produtos.slice(inicio, inicio + limit),
  };
}

// Usada por /produtos e /produtos/buscar. A ordem é: filtrar -> ordenar -> paginar
async function listar(filtros) {
  const { page, limit, categoria, nome, ordenarPor, ordem } = filtros;
  let produtos = await buscarProdutos(categoria);

  if (nome) {
    const termo = nome.toLowerCase();
    produtos = produtos.filter((p) => p.titulo.toLowerCase().includes(termo));
  }

  produtos = ordenar(produtos, ordenarPor, ordem);

  return paginar(produtos, page, limit);
}

// ---------- Rotas ----------

router.get('/produtos', async (req, res, next) => {
  try {
    const filtros = validarListagem(req.query);
    res.json(await listar(filtros));
  } catch (erro) {
    next(erro);
  }
});

// Precisa vir antes de /produtos/:id, senão "buscar" seria lido como um id
router.get('/produtos/buscar', async (req, res, next) => {
  try {
    const filtros = validarListagem(req.query);

    if (!filtros.nome) {
      throw new ErroHttp(400, 'Informe o parâmetro "nome". Exemplo: /api/produtos/buscar?nome=phone');
    }

    res.json(await listar(filtros));
  } catch (erro) {
    next(erro);
  }
});

router.get('/produtos/:id', async (req, res, next) => {
  try {
    const id = converterInteiroPositivo(req.params.id, 'id');
    const produto = await consultarApi(`/products/${id}`);

    res.json(formatarProduto(produto));
  } catch (erro) {
    if (erro.status === 404) {
      return next(new ErroHttp(404, `Produto com id ${req.params.id} não encontrado.`));
    }
    next(erro);
  }
});

router.get('/categorias', async (req, res, next) => {
  try {
    const categorias = await consultarApi('/products/categories');

    res.json({
      total: categorias.length,
      categorias: categorias.map((c) => ({ slug: c.slug, nome: c.name })),
    });
  } catch (erro) {
    next(erro);
  }
});

module.exports = router;
