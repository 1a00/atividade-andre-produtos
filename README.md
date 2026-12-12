# API de Produtos

API em Node.js e Express que consome a [DummyJSON](https://dummyjson.com/docs/products).

## Como executar

Requer Node.js 18 ou superior.

```bash
npm install
npm start
```

O servidor sobe em `http://localhost:3000` (use a variável `PORT` para mudar).

## Endpoints

| Método e rota | Descrição |
|---|---|
| `GET /api/produtos` | Lista produtos |
| `GET /api/produtos/:id` | Busca um produto pelo id |
| `GET /api/produtos/buscar?nome=phone` | Pesquisa pelo nome (título) |
| `GET /api/produtos?categoria=beauty` | Filtra por categoria |
| `GET /api/categorias` | Lista as categorias |

## Parâmetros da listagem e da busca

| Parâmetro | Valores | Padrão |
|---|---|---|
| `page` | inteiro a partir de 1 | `1` |
| `limit` | 1 a 100 | `10` |
| `categoria` | um `slug` de `/api/categorias` | todas |
| `nome` | trecho do título, sem diferenciar maiúsculas | sem filtro |
| `ordenarPor` | `titulo` ou `preco` | ordem da DummyJSON |
| `ordem` | `asc` ou `desc` (exige `ordenarPor`) | `asc` |

Todos podem ser combinados:

```
/api/produtos?categoria=smartphones&nome=iphone&ordenarPor=preco&ordem=desc&page=1&limit=3
```

## Formato da resposta

```json
{
  "metadados": {
    "page": 1,
    "limit": 10,
    "totalItens": 25,
    "totalPaginas": 3,
    "temPaginaAnterior": false,
    "temProximaPagina": true
  },
  "produtos": [
    {
      "id": 1,
      "titulo": "...",
      "descricao": "...",
      "preco": 9.99,
      "categoria": "beauty",
      "estoque": 99,
      "imagem": "https://..."
    }
  ]
}
```

## Códigos de status

| Status | Quando |
|---|---|
| `200` | Sucesso (inclusive lista vazia) |
| `400` | Parâmetro inválido ou não reconhecido |
| `404` | Produto, categoria ou rota inexistente |
| `500` | Erro interno |
| `502` | A DummyJSON falhou ou está inacessível |
| `504` | A DummyJSON não respondeu em 10 segundos |

## Consumo da API externa

- `/products?limit=0`: todos os produtos
- `/products/{id}`: um produto
- `/products/category/{slug}`: produtos de uma categoria
- `/products/category-list`: validação da categoria
- `/products/categories`: lista de categorias

A DummyJSON tem um endpoint de busca (`/products/search`), mas ele também procura na descrição e não combina com o filtro de categoria. Por isso o filtro por nome, a ordenação e a paginação são feitos no servidor, nesta ordem: filtrar, ordenar, paginar.
