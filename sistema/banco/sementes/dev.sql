-- Dados fictícios só para o ambiente local. Nunca usar dados reais de alunos aqui.
-- Duas escolas, para o isolamento ficar visível desde o primeiro dia.
insert into app.escolas (id, nome) values
  ('01900000-0000-7000-8000-00000000000a', 'Escola Alfa (fictícia)'),
  ('01900000-0000-7000-8000-00000000000b', 'Escola Beta (fictícia)')
on conflict do nothing;

insert into app.pessoas (id, nome) values
  ('01900000-0000-7000-8000-0000000000a1', 'Professora Ana'),
  ('01900000-0000-7000-8000-0000000000a2', 'Aluno Bruno'),
  ('01900000-0000-7000-8000-0000000000b1', 'Professor Caio'),
  ('01900000-0000-7000-8000-0000000000b2', 'Aluna Duda'),
  ('01900000-0000-7000-8000-0000000000c1', 'Diretora Elisa')
on conflict do nothing;

insert into app.membros (escola_id, pessoa_id, papel) values
  ('01900000-0000-7000-8000-00000000000a', '01900000-0000-7000-8000-0000000000a1', 'professor'),
  ('01900000-0000-7000-8000-00000000000a', '01900000-0000-7000-8000-0000000000a2', 'aluno'),
  ('01900000-0000-7000-8000-00000000000a', '01900000-0000-7000-8000-0000000000c1', 'direcao'),
  ('01900000-0000-7000-8000-00000000000b', '01900000-0000-7000-8000-0000000000b1', 'professor'),
  ('01900000-0000-7000-8000-00000000000b', '01900000-0000-7000-8000-0000000000b2', 'aluno'),
  ('01900000-0000-7000-8000-00000000000b', '01900000-0000-7000-8000-0000000000c1', 'direcao')
on conflict do nothing;
