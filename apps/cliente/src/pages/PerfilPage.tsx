import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  clientePerfilSchema,
  enderecoSchema,
  formatarCep,
  formatarReal,
  type Tables,
} from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useClienteAuth } from '../context/cliente-auth-context';
import { useFilial } from '../context/filial-context';
import { supabase } from '../lib/supabase';

const authFormSchema = z.object({
  email: z.string().email('Informe um e-mail válido'),
  password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres'),
});

export function PerfilPage() {
  const queryClient = useQueryClient();
  const { session, perfil, carregando, recarregarPerfil, sair } = useClienteAuth();
  const { filialSelecionada } = useFilial();

  const [modoCadastro, setModoCadastro] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erroAuth, setErroAuth] = useState<string | null>(null);
  const [msgAuth, setMsgAuth] = useState<string | null>(null);
  const [enviandoAuth, setEnviandoAuth] = useState(false);

  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cpf, setCpf] = useState('');
  const [lgpdAceito, setLgpdAceito] = useState(true);
  const [msgPerfil, setMsgPerfil] = useState<string | null>(null);
  const [erroPerfil, setErroPerfil] = useState<string | null>(null);

  const [cep, setCep] = useState('');
  const [logradouro, setLogradouro] = useState('');
  const [numero, setNumero] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('');
  const [referencia, setReferencia] = useState('');
  const [erroEndereco, setErroEndereco] = useState<string | null>(null);

  useEffect(() => {
    if (perfil) {
      setNome(perfil.nome);
      setTelefone(perfil.telefone);
      setCpf(perfil.cpf ?? '');
      const cons = perfil.consentimentos as { lgpd_aceito?: boolean } | null;
      setLgpdAceito(cons?.lgpd_aceito !== false);
    }
  }, [perfil]);

  useEffect(() => {
    if (filialSelecionada && !cidade) {
      setCidade(filialSelecionada.cidade);
    }
  }, [filialSelecionada, cidade]);

  const { data: enderecos = [] } = useQuery({
    queryKey: ['meus-enderecos', session?.user.id],
    enabled: Boolean(session?.user.id),
    queryFn: async (): Promise<Tables<'endereco'>[]> => {
      if (!session?.user.id) return [];
      const { data, error } = await supabase
        .from('endereco')
        .select('*')
        .eq('cliente_id', session.user.id)
        .order('cidade');

      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: zonasFilial = [] } = useQuery({
    queryKey: ['zonas-entrega', filialSelecionada?.id],
    enabled: Boolean(filialSelecionada?.id),
    queryFn: async () => {
      if (!filialSelecionada) return [];
      const { data, error } = await supabase
        .from('zona_entrega')
        .select('*')
        .eq('filial_id', filialSelecionada.id)
        .order('bairro');

      if (error) throw error;
      return data ?? [];
    },
  });

  const aoAutenticar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErroAuth(null);
    setMsgAuth(null);

    const parsed = authFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErroAuth(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      return;
    }

    setEnviandoAuth(true);
    if (modoCadastro) {
      const { data, error } = await supabase.auth.signUp(parsed.data);
      setEnviandoAuth(false);
      if (error) {
        setErroAuth(error.message);
        return;
      }
      if (!data.session) {
        setMsgAuth('Conta criada! Verifique seu e-mail para confirmar.');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      setEnviandoAuth(false);
      if (error) {
        setErroAuth(error.message);
      }
    }
  };

  const salvarPerfilMutation = useMutation({
    mutationFn: async () => {
      if (!session?.user.id) throw new Error('Sessão expirada.');
      if (!lgpdAceito) {
        throw new Error('É necessário aceitar os termos de privacidade (LGPD) para continuar.');
      }
      const parsed = clientePerfilSchema.safeParse({ nome, telefone, cpf });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      }

      const { error } = await supabase.from('cliente').upsert({
        id: session.user.id,
        nome: parsed.data.nome,
        telefone: parsed.data.telefone,
        cpf: parsed.data.cpf && parsed.data.cpf.length > 0 ? parsed.data.cpf : null,
        consentimentos: {
          lgpd_aceito: true,
          atualizado_em: new Date().toISOString(),
        },
      });

      if (error) throw error;
    },
    onSuccess: async () => {
      setErroPerfil(null);
      setMsgPerfil('Dados salvos com sucesso.');
      await recarregarPerfil();
    },
    onError: (err) => {
      setMsgPerfil(null);
      setErroPerfil(err instanceof Error ? err.message : 'Erro ao salvar perfil');
    },
  });

  const criarEnderecoMutation = useMutation({
    mutationFn: async () => {
      if (!session?.user.id) throw new Error('Sessão expirada.');
      if (!perfil) {
        throw new Error('Salve primeiro seus dados pessoais antes de cadastrar um endereço.');
      }
      const parsed = enderecoSchema.safeParse({
        cep,
        logradouro,
        numero,
        bairro,
        cidade,
        referencia: referencia || undefined,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? 'Endereço inválido');
      }

      const { error } = await supabase.from('endereco').insert({
        cliente_id: session.user.id,
        cep: parsed.data.cep,
        logradouro: parsed.data.logradouro,
        numero: parsed.data.numero,
        bairro: parsed.data.bairro,
        cidade: parsed.data.cidade,
        referencia: parsed.data.referencia ?? null,
      });

      if (error) throw error;
    },
    onSuccess: async () => {
      setErroEndereco(null);
      setCep('');
      setLogradouro('');
      setNumero('');
      setBairro('');
      setReferencia('');
      await queryClient.invalidateQueries({ queryKey: ['meus-enderecos'] });
    },
    onError: (err) => {
      setErroEndereco(err instanceof Error ? err.message : 'Erro ao salvar endereço');
    },
  });

  const removerEnderecoMutation = useMutation({
    mutationFn: async (enderecoId: string) => {
      const { error } = await supabase.from('endereco').delete().eq('id', enderecoId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meus-enderecos'] });
    },
  });

  if (carregando) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Verificando sessão...</p>
      </Card>
    );
  }

  if (!session) {
    return (
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-4">
          <div>
            <Badge variante="primaria">Acesso do cliente</Badge>
            <h1 className="mt-2 font-titulo text-xl font-bold text-primaria-escura">
              {modoCadastro ? 'Criar conta' : 'Entrar na Farmácia Santa Ana'}
            </h1>
            <p className="text-xs text-slate-600">
              Entre para salvar endereços, finalizar pedidos e enviar receitas.
            </p>
          </div>

          <form onSubmit={(e) => void aoAutenticar(e)} className="flex flex-col gap-3">
            <Input
              label="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              autoComplete="email"
            />
            <Input
              label="Senha"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              autoComplete={modoCadastro ? 'new-password' : 'current-password'}
            />

            {erroAuth ? <p className="text-xs font-semibold text-alerta">{erroAuth}</p> : null}
            {msgAuth ? <p className="text-xs font-semibold text-sucesso">{msgAuth}</p> : null}

            <Button type="submit" disabled={enviandoAuth} tamanho="lg">
              {enviandoAuth ? 'Aguarde...' : modoCadastro ? 'Cadastrar' : 'Entrar'}
            </Button>

            <Button
              type="button"
              variante="fantasma"
              onClick={() => {
                setModoCadastro(!modoCadastro);
                setErroAuth(null);
              }}
            >
              {modoCadastro ? 'Já tenho conta (entrar)' : 'Ainda não tenho conta (cadastrar)'}
            </Button>
          </form>

          {import.meta.env.DEV ? (
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Ambiente local (demo)
              </p>
              <Button
                tamanho="sm"
                variante="secundaria"
                className="w-full"
                onClick={() => {
                  setModoCadastro(false);
                  setEmail('cliente@santaana.local');
                  setPassword('123456');
                }}
              >
                Preencher conta demo (cliente@santaana.local)
              </Button>
            </div>
          ) : null}
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-titulo text-xl font-bold text-primaria-escura">Meu perfil</h1>
          <p className="text-xs text-slate-600">{session.user.email}</p>
        </div>
        <Button tamanho="sm" variante="secundaria" onClick={() => void sair()}>
          Sair
        </Button>
      </div>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-titulo text-base font-bold text-primaria-escura">Dados pessoais</h2>
          {perfil ? (
            <Badge variante="sucesso">Cadastro ativo</Badge>
          ) : (
            <Badge variante="alerta">Complete para comprar</Badge>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            salvarPerfilMutation.mutate();
          }}
          className="flex flex-col gap-3"
        >
          <Input
            label="Nome completo"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Maria Eduarda"
          />
          <Input
            label="WhatsApp / Telefone com DDD"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            placeholder="81999990000"
          />
          <Input
            label="CPF (opcional)"
            value={cpf}
            onChange={(e) => setCpf(e.target.value)}
            placeholder="Somente números"
          />

          <label className="flex items-start gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={lgpdAceito}
              onChange={(e) => setLgpdAceito(e.target.checked)}
              className="mt-0.5 accent-primaria"
            />
            <span>
              Concordo com o uso dos meus dados e receitas exclusivamente para atendimento,
              validação farmacêutica e entrega pela Farmácia Santa Ana (LGPD).
            </span>
          </label>

          {erroPerfil ? <p className="text-xs font-semibold text-alerta">{erroPerfil}</p> : null}
          {msgPerfil ? <p className="text-xs font-semibold text-sucesso">{msgPerfil}</p> : null}

          <Button type="submit" disabled={salvarPerfilMutation.isPending}>
            {salvarPerfilMutation.isPending ? 'Salvando...' : 'Salvar dados'}
          </Button>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-titulo text-base font-bold text-primaria-escura">Meus endereços</h2>

        {enderecos.length === 0 ? (
          <p className="text-xs text-slate-500">Nenhum endereço cadastrado ainda.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {enderecos.map((end) => (
              <div
                key={end.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-primaria-escura">
                    {end.logradouro}, {end.numero}
                  </p>
                  <p className="text-slate-600">
                    {end.bairro} · {end.cidade} · CEP {formatarCep(end.cep)}
                  </p>
                  {end.referencia ? <p className="text-slate-500">Ref.: {end.referencia}</p> : null}
                </div>
                <Button
                  tamanho="sm"
                  variante="fantasma"
                  disabled={removerEnderecoMutation.isPending}
                  onClick={() => removerEnderecoMutation.mutate(end.id)}
                >
                  Excluir
                </Button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            criarEnderecoMutation.mutate();
          }}
          className="mt-2 flex flex-col gap-3 border-t border-slate-100 pt-3"
        >
          <p className="font-titulo text-sm font-bold text-primaria-escura">Novo endereço</p>
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="CEP"
              value={cep}
              onChange={(e) => setCep(formatarCep(e.target.value))}
              placeholder="55540-000"
            />
            <Input
              label="Número"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              placeholder="120"
            />
          </div>
          <Input
            label="Logradouro"
            value={logradouro}
            onChange={(e) => setLogradouro(e.target.value)}
            placeholder="Rua / Avenida"
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Bairro"
              value={bairro}
              onChange={(e) => setBairro(e.target.value)}
              placeholder="Centro"
            />
            <Input
              label="Cidade"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Ribeirão - PE"
            />
          </div>

          {zonasFilial.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {zonasFilial.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    setBairro(z.bairro);
                    setCidade(z.cidade);
                  }}
                  className="rounded-full bg-fundo-claro px-2.5 py-1 text-[11px] font-semibold text-primaria-escura hover:bg-primaria/15"
                >
                  {z.bairro} ({formatarReal(z.taxa)})
                </button>
              ))}
            </div>
          ) : null}

          <Input
            label="Referência (opcional)"
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="Portão branco"
          />

          {erroEndereco ? (
            <p className="text-xs font-semibold text-alerta">{erroEndereco}</p>
          ) : null}

          <Button type="submit" variante="secundaria" disabled={criarEnderecoMutation.isPending}>
            {criarEnderecoMutation.isPending ? 'Adicionando...' : 'Adicionar endereço'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
