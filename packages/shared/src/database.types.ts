
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "cliente": {
                  Row: {
                    "consentimentos": NonNullable<Json>,"cpf": string | null,"id": string,"nome": string,"telefone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consentimentos"?: NonNullable<Json>,"cpf"?: string | null,"id": string,"nome": string,"telefone": string
                  }
                  Update: {
                    "consentimentos"?: NonNullable<Json>,"cpf"?: string | null,"id"?: string,"nome"?: string,"telefone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"endereco": {
                  Row: {
                    "bairro": string,"cep": string,"cidade": string,"cliente_id": string,"id": string,"lat": number | null,"lng": number | null,"logradouro": string,"numero": string,"referencia": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bairro": string,"cep": string,"cidade": string,"cliente_id": string,"id"?: string,"lat"?: number | null,"lng"?: number | null,"logradouro": string,"numero": string,"referencia"?: string | null
                  }
                  Update: {
                    "bairro"?: string,"cep"?: string,"cidade"?: string,"cliente_id"?: string,"id"?: string,"lat"?: number | null,"lng"?: number | null,"logradouro"?: string,"numero"?: string,"referencia"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "endereco_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "cliente"
      referencedColumns: ["id"]
    }
                  ]
                },"estoque_filial": {
                  Row: {
                    "atualizado_em": string,"filial_id": string,"preco": number,"preco_promo": number | null,"produto_id": string,"qtd": number
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"filial_id": string,"preco": number,"preco_promo"?: number | null,"produto_id": string,"qtd"?: number
                  }
                  Update: {
                    "atualizado_em"?: string,"filial_id"?: string,"preco"?: number,"preco_promo"?: number | null,"produto_id"?: string,"qtd"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "estoque_filial_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "catalogo_filial"
      referencedColumns: ["filial_id"]
    },{
      foreignKeyName: "estoque_filial_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "filial"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "estoque_filial_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "catalogo_filial"
      referencedColumns: ["produto_id"]
    },{
      foreignKeyName: "estoque_filial_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "produto"
      referencedColumns: ["id"]
    }
                  ]
                },"evento_pedido": {
                  Row: {
                    "created_at": string,"de": Database["public"]['Enums']["status_pedido"] | null,"id": string,"para": Database["public"]['Enums']["status_pedido"],"pedido_id": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"de"?: Database["public"]['Enums']["status_pedido"] | null,"id"?: string,"para": Database["public"]['Enums']["status_pedido"],"pedido_id": string,"usuario_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"de"?: Database["public"]['Enums']["status_pedido"] | null,"id"?: string,"para"?: Database["public"]['Enums']["status_pedido"],"pedido_id"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "evento_pedido_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedido"
      referencedColumns: ["id"]
    }
                  ]
                },"filial": {
                  Row: {
                    "afe": string,"ativa": boolean,"cep_prefixo": string | null,"cidade": string,"cnpj": string,"crf": string,"endereco": string,"farmaceutico_nome": string,"horarios": NonNullable<Json>,"id": string,"lat": number | null,"lng": number | null,"nome": string,"whatsapp": string
                  }
                  ComputedFields: never
                  Insert: {
                    "afe": string,"ativa"?: boolean,"cep_prefixo"?: string | null,"cidade": string,"cnpj": string,"crf": string,"endereco": string,"farmaceutico_nome": string,"horarios"?: NonNullable<Json>,"id"?: string,"lat"?: number | null,"lng"?: number | null,"nome": string,"whatsapp"?: string
                  }
                  Update: {
                    "afe"?: string,"ativa"?: boolean,"cep_prefixo"?: string | null,"cidade"?: string,"cnpj"?: string,"crf"?: string,"endereco"?: string,"farmaceutico_nome"?: string,"horarios"?: NonNullable<Json>,"id"?: string,"lat"?: number | null,"lng"?: number | null,"nome"?: string,"whatsapp"?: string
                  }
                  Relationships: [
                    
                  ]
                },"item_pedido": {
                  Row: {
                    "exige_receita": boolean,"id": string,"nome_snapshot": string,"pedido_id": string,"preco_unit": number,"produto_id": string,"qtd": number
                  }
                  ComputedFields: never
                  Insert: {
                    "exige_receita"?: boolean,"id"?: string,"nome_snapshot": string,"pedido_id": string,"preco_unit": number,"produto_id": string,"qtd": number
                  }
                  Update: {
                    "exige_receita"?: boolean,"id"?: string,"nome_snapshot"?: string,"pedido_id"?: string,"preco_unit"?: number,"produto_id"?: string,"qtd"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "item_pedido_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedido"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "item_pedido_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "catalogo_filial"
      referencedColumns: ["produto_id"]
    },{
      foreignKeyName: "item_pedido_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "produto"
      referencedColumns: ["id"]
    }
                  ]
                },"log_acesso_receita": {
                  Row: {
                    "created_at": string,"id": string,"receita_id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"receita_id": string,"usuario_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"receita_id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "log_acesso_receita_receita_id_fkey"
      columns: ["receita_id"]
isOneToOne: false
      referencedRelation: "receita"
      referencedColumns: ["id"]
    }
                  ]
                },"pagamento": {
                  Row: {
                    "gateway": string,"gateway_id": string | null,"id": string,"payload": NonNullable<Json>,"pedido_id": string,"status": string,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "gateway": string,"gateway_id"?: string | null,"id"?: string,"payload"?: NonNullable<Json>,"pedido_id": string,"status": string,"valor": number
                  }
                  Update: {
                    "gateway"?: string,"gateway_id"?: string | null,"id"?: string,"payload"?: NonNullable<Json>,"pedido_id"?: string,"status"?: string,"valor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pagamento_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedido"
      referencedColumns: ["id"]
    }
                  ]
                },"pedido": {
                  Row: {
                    "cliente_id": string,"created_at": string,"desconto": number,"endereco_snapshot": Json | null,"filial_id": string,"forma_pagamento": string,"frete": number,"id": string,"numero": number,"observacao": string | null,"status": Database["public"]['Enums']["status_pedido"],"subtotal": number,"tipo_entrega": string,"total": number,"troco_para": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id": string,"created_at"?: string,"desconto"?: number,"endereco_snapshot"?: Json | null,"filial_id": string,"forma_pagamento": string,"frete"?: number,"id"?: string,"numero"?: never,"observacao"?: string | null,"status"?: Database["public"]['Enums']["status_pedido"],"subtotal": number,"tipo_entrega": string,"total": number,"troco_para"?: number | null
                  }
                  Update: {
                    "cliente_id"?: string,"created_at"?: string,"desconto"?: number,"endereco_snapshot"?: Json | null,"filial_id"?: string,"forma_pagamento"?: string,"frete"?: number,"id"?: string,"numero"?: never,"observacao"?: string | null,"status"?: Database["public"]['Enums']["status_pedido"],"subtotal"?: number,"tipo_entrega"?: string,"total"?: number,"troco_para"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedido_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "cliente"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedido_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "catalogo_filial"
      referencedColumns: ["filial_id"]
    },{
      foreignKeyName: "pedido_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "filial"
      referencedColumns: ["id"]
    }
                  ]
                },"produto": {
                  Row: {
                    "categoria": string,"ean": string,"exige_receita": boolean,"id": string,"imagem_url": string | null,"marca": string,"nome": string,"tipo_regulatorio": Database["public"]['Enums']["tipo_regulatorio"],"vendavel_app": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria": string,"ean": string,"exige_receita"?: boolean,"id"?: string,"imagem_url"?: string | null,"marca": string,"nome": string,"tipo_regulatorio"?: Database["public"]['Enums']["tipo_regulatorio"],"vendavel_app"?: boolean
                  }
                  Update: {
                    "categoria"?: string,"ean"?: string,"exige_receita"?: boolean,"id"?: string,"imagem_url"?: string | null,"marca"?: string,"nome"?: string,"tipo_regulatorio"?: Database["public"]['Enums']["tipo_regulatorio"],"vendavel_app"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"receita": {
                  Row: {
                    "cliente_id": string,"conferida_entrega": boolean,"expira_em": string | null,"farmaceutico_id": string | null,"id": string,"motivo": string | null,"pedido_id": string,"status": Database["public"]['Enums']["status_receita"],"storage_path": string,"validada_em": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id": string,"conferida_entrega"?: boolean,"expira_em"?: string | null,"farmaceutico_id"?: string | null,"id"?: string,"motivo"?: string | null,"pedido_id": string,"status"?: Database["public"]['Enums']["status_receita"],"storage_path": string,"validada_em"?: string | null
                  }
                  Update: {
                    "cliente_id"?: string,"conferida_entrega"?: boolean,"expira_em"?: string | null,"farmaceutico_id"?: string | null,"id"?: string,"motivo"?: string | null,"pedido_id"?: string,"status"?: Database["public"]['Enums']["status_receita"],"storage_path"?: string,"validada_em"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "receita_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "cliente"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receita_farmaceutico_id_fkey"
      columns: ["farmaceutico_id"]
isOneToOne: false
      referencedRelation: "usuario_loja"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receita_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedido"
      referencedColumns: ["id"]
    }
                  ]
                },"usuario_loja": {
                  Row: {
                    "filial_id": string,"id": string,"nome": string,"papel": Database["public"]['Enums']["papel_loja"]
                  }
                  ComputedFields: never
                  Insert: {
                    "filial_id": string,"id": string,"nome": string,"papel": Database["public"]['Enums']["papel_loja"]
                  }
                  Update: {
                    "filial_id"?: string,"id"?: string,"nome"?: string,"papel"?: Database["public"]['Enums']["papel_loja"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "usuario_loja_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "catalogo_filial"
      referencedColumns: ["filial_id"]
    },{
      foreignKeyName: "usuario_loja_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "filial"
      referencedColumns: ["id"]
    }
                  ]
                },"zona_entrega": {
                  Row: {
                    "bairro": string,"cidade": string,"filial_id": string,"id": string,"pedido_minimo": number,"prazo_min": number,"taxa": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bairro": string,"cidade": string,"filial_id": string,"id"?: string,"pedido_minimo"?: number,"prazo_min": number,"taxa": number
                  }
                  Update: {
                    "bairro"?: string,"cidade"?: string,"filial_id"?: string,"id"?: string,"pedido_minimo"?: number,"prazo_min"?: number,"taxa"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "zona_entrega_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "catalogo_filial"
      referencedColumns: ["filial_id"]
    },{
      foreignKeyName: "zona_entrega_filial_id_fkey"
      columns: ["filial_id"]
isOneToOne: false
      referencedRelation: "filial"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "catalogo_filial": {
                  Row: {
                    "atualizado_em": string,"categoria": string,"ean": string,"exige_receita": boolean,"filial_cidade": string,"filial_id": string,"filial_nome": string,"imagem_url": string | null,"marca": string,"nome": string,"preco": number,"preco_promo": number | null,"produto_id": string,"qtd": number,"tipo_regulatorio": Database["public"]['Enums']["tipo_regulatorio"],"vendavel_app": boolean
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "avaliar_receita":
{ Args: { "p_decisao": Database["public"]['Enums']["status_receita"],"p_expira_em"?: string,"p_motivo"?: string,"p_receita_id": string }; Returns: {
              "cliente_id": string,
"conferida_entrega": boolean,
"expira_em": string | null,
"farmaceutico_id": string | null,
"id": string,
"motivo": string | null,
"pedido_id": string,
"status": Database["public"]['Enums']["status_receita"],
"storage_path": string,
"validada_em": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "receita"
        isOneToOne: true
        isSetofReturn: false
      } },
"avancar_status_pedido":
{ Args: { "p_novo_status": Database["public"]['Enums']["status_pedido"],"p_pedido_id": string }; Returns: {
              "cliente_id": string,
"created_at": string,
"desconto": number,
"endereco_snapshot": Json | null,
"filial_id": string,
"forma_pagamento": string,
"frete": number,
"id": string,
"numero": number,
"observacao": string | null,
"status": Database["public"]['Enums']["status_pedido"],
"subtotal": number,
"tipo_entrega": string,
"total": number,
"troco_para": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "pedido"
        isOneToOne: true
        isSetofReturn: false
      } },
"confirmar_conferencia_receita_entrega":
{ Args: { "p_pedido_id": string }; Returns: undefined
                           },
"criar_pedido":
{ Args: { "p_endereco_id"?: string,"p_filial_id": string,"p_forma_pagamento": string,"p_itens": Json,"p_observacao"?: string,"p_tipo_entrega": string,"p_troco_para"?: number }; Returns: {
              "cliente_id": string,
"created_at": string,
"desconto": number,
"endereco_snapshot": Json | null,
"filial_id": string,
"forma_pagamento": string,
"frete": number,
"id": string,
"numero": number,
"observacao": string | null,
"status": Database["public"]['Enums']["status_pedido"],
"subtotal": number,
"tipo_entrega": string,
"total": number,
"troco_para": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "pedido"
        isOneToOne: true
        isSetofReturn: false
      } },
"eh_farmaceutico_da_filial":
{ Args: { "p_filial_id": string }; Returns: boolean
                           },
"expirar_pedidos_pendentes":
{ Args: { "p_horas_receita"?: number,"p_min_pix"?: number }; Returns: number
                           },
"expurgar_receitas_expiradas":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"meu_papel_loja":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["papel_loja"]
                           },
"minha_filial_loja":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"registrar_acesso_receita":
{ Args: { "p_receita_id": string }; Returns: undefined
                           },
"resumo_mensal_filial":
{ Args: { "p_ano": number,"p_filial_id": string,"p_mes": number }; Returns: {
              "faturamento_bruto": number,"pedidos_cancelados": number,"pedidos_concluidos": number,"ticket_medio": number,"total_pedidos": number
            }[]
                           }
          }
          Enums: {
            "papel_loja": "atendente"|"farmaceutico"|"entregador"|"admin","status_pedido": "criado"|"aguardando_receita"|"aguardando_pagamento"|"confirmado"|"em_separacao"|"pronto"|"saiu_para_entrega"|"entregue"|"aguardando_retirada"|"retirado"|"cancelado"|"expirado","status_receita": "pendente"|"aprovada"|"rejeitada"|"ajuste_solicitado","tipo_regulatorio": "livre"|"mip"|"tarja_vermelha"|"antimicrobiano"|"controlado"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "papel_loja": ["atendente", "farmaceutico", "entregador", "admin"],"status_pedido": ["criado", "aguardando_receita", "aguardando_pagamento", "confirmado", "em_separacao", "pronto", "saiu_para_entrega", "entregue", "aguardando_retirada", "retirado", "cancelado", "expirado"],"status_receita": ["pendente", "aprovada", "rejeitada", "ajuste_solicitado"],"tipo_regulatorio": ["livre", "mip", "tarja_vermelha", "antimicrobiano", "controlado"]
          }
        }
} as const
