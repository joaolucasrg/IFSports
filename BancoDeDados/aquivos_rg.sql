
ALTER TABLE login_aluno
ADD COLUMN documento_arquivo MEDIUMBLOB NULL,
ADD COLUMN documento_nome VARCHAR(255) NULL,
ADD COLUMN documento_tipo VARCHAR(100) NULL,
ADD COLUMN documento_atualizado_em DATETIME NULL;
