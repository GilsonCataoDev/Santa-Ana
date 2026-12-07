import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { z } from 'npm:zod@3.24.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CriarPixInputSchema = z.object({
  pedido_id: z.string().uuid('pedido_id deve ser um UUID válido'),
});

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return Response.json(
      { error: 'Método não permitido. Use POST.' },
      { status: 405, headers: corsHeaders },
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return Response.json(
      { error: 'Variáveis de ambiente do Supabase não configuradas.' },
      { status: 500, headers: corsHeaders },
    );
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return Response.json(
      { error: 'Token de autenticação ausente.' },
      { status: 401, headers: corsHeaders },
    );
  }

  try {
    const body = await req.json();
    const parsed = CriarPixInputSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: 'Payload inválido', detalhes: parsed.error.flatten() },
        { status: 400, headers: corsHeaders },
      );
    }

    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await anonClient.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: 'Sessão inválida.' }, { status: 401, headers: corsHeaders });
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: pedido, error: pedidoError } = await serviceClient
      .from('pedido')
      .select('id, numero, cliente_id, total, status, forma_pagamento')
      .eq('id', parsed.data.pedido_id)
      .maybeSingle();

    if (pedidoError || !pedido) {
      return Response.json(
        { error: 'Pedido não encontrado.' },
        { status: 404, headers: corsHeaders },
      );
    }

    if (pedido.cliente_id !== user.id) {
      return Response.json(
        { error: 'Você não tem permissão para pagar este pedido.' },
        { status: 403, headers: corsHeaders },
      );
    }

    if (pedido.forma_pagamento !== 'pix' || pedido.status !== 'aguardando_pagamento') {
      return Response.json(
        { error: 'Este pedido não está aguardando pagamento via Pix.' },
        { status: 400, headers: corsHeaders },
      );
    }

    // Idempotência: reutiliza Pix pendente já gerado para este pedido
    const { data: pagExistente } = await serviceClient
      .from('pagamento')
      .select('gateway, gateway_id, status, valor, payload')
      .eq('pedido_id', pedido.id)
      .eq('status', 'pending')
      .maybeSingle();

    const payloadExistente = (pagExistente?.payload ?? null) as {
      qr_code?: string;
      qr_code_base64?: string | null;
      ticket_url?: string | null;
      expires_at?: string;
      modo_demo?: boolean;
    } | null;

    const naoExpirado =
      !payloadExistente?.expires_at || new Date(payloadExistente.expires_at).getTime() > Date.now();

    if (pagExistente && payloadExistente?.qr_code && naoExpirado) {
      return Response.json(
        {
          gateway: pagExistente.gateway,
          gateway_id: pagExistente.gateway_id,
          status: pagExistente.status,
          valor: pagExistente.valor,
          qr_code: payloadExistente.qr_code,
          qr_code_base64: payloadExistente.qr_code_base64 ?? null,
          ticket_url: payloadExistente.ticket_url ?? null,
          expires_at: payloadExistente.expires_at ?? null,
          modo_demo: Boolean(payloadExistente.modo_demo),
        },
        { status: 200, headers: corsHeaders },
      );
    }

    const expiraEm = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const mpToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
    const mpNotificationUrl = Deno.env.get('MERCADOPAGO_NOTIFICATION_URL');

    if (mpToken && !mpToken.startsWith('coloque-aqui')) {
      const mpBody: Record<string, unknown> = {
        transaction_amount: Number(pedido.total),
        description: `Farmácia Santa Ana - Pedido #${pedido.numero}`,
        payment_method_id: 'pix',
        external_reference: pedido.id,
        date_of_expiration: expiraEm,
        payer: {
          email: user.email ?? 'cliente@farmaciasantaana.com.br',
        },
      };

      if (mpNotificationUrl && !mpNotificationUrl.includes('seu-projeto')) {
        mpBody.notification_url = mpNotificationUrl;
      }

      const mpRes = await fetch('https://api.mercadopago.com/v1/payments', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${mpToken}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': pagExistente ? `${pedido.id}-${Date.now()}` : pedido.id,
        },
        body: JSON.stringify(mpBody),
      });

      const mpData = (await mpRes.json()) as {
        id?: number | string;
        status?: string;
        message?: string;
        point_of_interaction?: {
          transaction_data?: {
            qr_code?: string;
            qr_code_base64?: string;
            ticket_url?: string;
          };
        };
      };

      if (!mpRes.ok || !mpData.id) {
        return Response.json(
          { error: mpData.message ?? 'Erro ao criar cobrança Pix no Mercado Pago.' },
          { status: 502, headers: corsHeaders },
        );
      }

      const txData = mpData.point_of_interaction?.transaction_data;
      const payloadSalvo = {
        qr_code: txData?.qr_code ?? '',
        qr_code_base64: txData?.qr_code_base64 ?? null,
        ticket_url: txData?.ticket_url ?? null,
        expires_at: expiraEm,
        modo_demo: false,
      };

      const { error: upsertErr } = await serviceClient.from('pagamento').upsert(
        {
          pedido_id: pedido.id,
          gateway: 'mercado_pago',
          gateway_id: String(mpData.id),
          status: mpData.status ?? 'pending',
          valor: pedido.total,
          payload: payloadSalvo,
        },
        { onConflict: 'gateway,gateway_id' },
      );

      if (upsertErr) {
        return Response.json({ error: upsertErr.message }, { status: 500, headers: corsHeaders });
      }

      return Response.json(
        {
          gateway: 'mercado_pago',
          gateway_id: String(mpData.id),
          status: mpData.status ?? 'pending',
          valor: pedido.total,
          ...payloadSalvo,
        },
        { status: 200, headers: corsHeaders },
      );
    }

    // Modo demonstração local (sem token Mercado Pago configurado)
    const demoGatewayId = `local-pix-${pedido.id}`;
    const valorFormatado = Number(pedido.total).toFixed(2);
    const demoQrCode = `00020126580014br.gov.bcb.pix0136santa-ana-demo-local-${pedido.numero}520400005303986540${valorFormatado.length}${valorFormatado}5802BR5919FARMACIA SANTA ANA6009PERNAMBUCO62070503***6304DEMO`;
    const demoPayload = {
      qr_code: demoQrCode,
      qr_code_base64: null,
      ticket_url: null,
      expires_at: expiraEm,
      modo_demo: true,
    };

    const { error: demoErr } = await serviceClient.from('pagamento').upsert(
      {
        pedido_id: pedido.id,
        gateway: 'mercado_pago_local',
        gateway_id: demoGatewayId,
        status: 'pending',
        valor: pedido.total,
        payload: demoPayload,
      },
      { onConflict: 'gateway,gateway_id' },
    );

    if (demoErr) {
      return Response.json({ error: demoErr.message }, { status: 500, headers: corsHeaders });
    }

    return Response.json(
      {
        gateway: 'mercado_pago_local',
        gateway_id: demoGatewayId,
        status: 'pending',
        valor: pedido.total,
        ...demoPayload,
      },
      { status: 200, headers: corsHeaders },
    );
  } catch (err) {
    return Response.json(
      {
        error: 'Erro ao gerar cobrança Pix',
        detalhe: err instanceof Error ? err.message : String(err),
      },
      { status: 400, headers: corsHeaders },
    );
  }
});
