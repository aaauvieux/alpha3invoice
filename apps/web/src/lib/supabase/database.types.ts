export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3"
  }
  app: {
    Tables: {
      ai_prompts: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          prompt: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          prompt: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          prompt?: string
          updated_at?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          active: boolean
          address_line: string | null
          city: string | null
          country: string
          country_code: string
          created_at: string
          email: string | null
          iban: string | null
          id: string
          legacy_id: number | null
          legal_name: string
          nif: string | null
          notes: string | null
          payment_terms_days: number | null
          phone: string | null
          postal_code: string | null
          province: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          address_line?: string | null
          city?: string | null
          country?: string
          country_code?: string
          created_at?: string
          email?: string | null
          iban?: string | null
          id?: string
          legacy_id?: number | null
          legal_name: string
          nif?: string | null
          notes?: string | null
          payment_terms_days?: number | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          address_line?: string | null
          city?: string | null
          country?: string
          country_code?: string
          created_at?: string
          email?: string | null
          iban?: string | null
          id?: string
          legacy_id?: number | null
          legal_name?: string
          nif?: string | null
          notes?: string | null
          payment_terms_days?: number | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_lines: {
        Row: {
          created_at: string
          description: string
          discount_pct: number
          document_id: string
          id: string
          line_base: number | null
          position: number
          product_id: string | null
          quantity: number
          surcharge_rate: number
          tenant_id: string
          unit_price: number
          updated_at: string
          vat_rate: number
        }
        Insert: {
          created_at?: string
          description: string
          discount_pct?: number
          document_id: string
          id?: string
          line_base?: number | null
          position?: number
          product_id?: string | null
          quantity?: number
          surcharge_rate?: number
          tenant_id: string
          unit_price?: number
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          created_at?: string
          description?: string
          discount_pct?: number
          document_id?: string
          id?: string
          line_base?: number | null
          position?: number
          product_id?: string | null
          quantity?: number
          surcharge_rate?: number
          tenant_id?: string
          unit_price?: number
          updated_at?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_links: {
        Row: {
          created_at: string
          from_document_id: string
          id: string
          tenant_id: string
          to_document_id: string
        }
        Insert: {
          created_at?: string
          from_document_id: string
          id?: string
          tenant_id: string
          to_document_id: string
        }
        Update: {
          created_at?: string
          from_document_id?: string
          id?: string
          tenant_id?: string
          to_document_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["from_document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["from_document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["from_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["from_document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["from_document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["from_document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_links_to_document_id_fkey"
            columns: ["to_document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_to_document_id_fkey"
            columns: ["to_document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_to_document_id_fkey"
            columns: ["to_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_links_to_document_id_fkey"
            columns: ["to_document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_to_document_id_fkey"
            columns: ["to_document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_to_document_id_fkey"
            columns: ["to_document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
        ]
      }
      document_series: {
        Row: {
          code: string
          created_at: string
          doc_type: string
          id: string
          next_number: number
          tenant_id: string
          updated_at: string
          year: number
        }
        Insert: {
          code: string
          created_at?: string
          doc_type: string
          id?: string
          next_number?: number
          tenant_id: string
          updated_at?: string
          year: number
        }
        Update: {
          code?: string
          created_at?: string
          doc_type?: string
          id?: string
          next_number?: number
          tenant_id?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_series_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_templates: {
        Row: {
          accent_color: string | null
          background_path: string | null
          created_at: string
          doc_type: string
          footer_text: string | null
          id: string
          margin_bottom_mm: number
          margin_left_mm: number
          margin_right_mm: number
          margin_top_mm: number
          show_logo: boolean
          tenant_id: string
          updated_at: string
        }
        Insert: {
          accent_color?: string | null
          background_path?: string | null
          created_at?: string
          doc_type: string
          footer_text?: string | null
          id?: string
          margin_bottom_mm?: number
          margin_left_mm?: number
          margin_right_mm?: number
          margin_top_mm?: number
          show_logo?: boolean
          tenant_id: string
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          background_path?: string | null
          created_at?: string
          doc_type?: string
          footer_text?: string | null
          id?: string
          margin_bottom_mm?: number
          margin_left_mm?: number
          margin_right_mm?: number
          margin_top_mm?: number
          show_logo?: boolean
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          created_by: string | null
          customer_address: string | null
          customer_city: string | null
          customer_country: string | null
          customer_country_code: string | null
          customer_email: string | null
          customer_id: string | null
          customer_name: string | null
          customer_nif: string | null
          customer_postal_code: string | null
          customer_province: string | null
          discount_pct: number
          doc_type: string
          due_date: string | null
          full_number: string | null
          id: string
          invoice_type: string | null
          irpf_amount: number
          irpf_rate: number
          issue_date: string | null
          issued_at: string | null
          issued_by: string | null
          legacy_id: number | null
          legacy_table: string | null
          notes: string | null
          number: number | null
          operation_date: string | null
          pdf_path: string | null
          project_id: string | null
          rectification_reason: string | null
          rectification_type: string | null
          rectified_document_id: string | null
          sent_at: string | null
          series_id: string | null
          source_document_id: string | null
          status: string
          surcharge_total: number
          tax_base: number
          tenant_id: string
          total: number
          updated_at: string
          vat_total: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_address?: string | null
          customer_city?: string | null
          customer_country?: string | null
          customer_country_code?: string | null
          customer_email?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_nif?: string | null
          customer_postal_code?: string | null
          customer_province?: string | null
          discount_pct?: number
          doc_type: string
          due_date?: string | null
          full_number?: string | null
          id?: string
          invoice_type?: string | null
          irpf_amount?: number
          irpf_rate?: number
          issue_date?: string | null
          issued_at?: string | null
          issued_by?: string | null
          legacy_id?: number | null
          legacy_table?: string | null
          notes?: string | null
          number?: number | null
          operation_date?: string | null
          pdf_path?: string | null
          project_id?: string | null
          rectification_reason?: string | null
          rectification_type?: string | null
          rectified_document_id?: string | null
          sent_at?: string | null
          series_id?: string | null
          source_document_id?: string | null
          status?: string
          surcharge_total?: number
          tax_base?: number
          tenant_id: string
          total?: number
          updated_at?: string
          vat_total?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_address?: string | null
          customer_city?: string | null
          customer_country?: string | null
          customer_country_code?: string | null
          customer_email?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_nif?: string | null
          customer_postal_code?: string | null
          customer_province?: string | null
          discount_pct?: number
          doc_type?: string
          due_date?: string | null
          full_number?: string | null
          id?: string
          invoice_type?: string | null
          irpf_amount?: number
          irpf_rate?: number
          issue_date?: string | null
          issued_at?: string | null
          issued_by?: string | null
          legacy_id?: number | null
          legacy_table?: string | null
          notes?: string | null
          number?: number | null
          operation_date?: string | null
          pdf_path?: string | null
          project_id?: string | null
          rectification_reason?: string | null
          rectification_type?: string | null
          rectified_document_id?: string | null
          sent_at?: string | null
          series_id?: string | null
          source_document_id?: string | null
          status?: string
          surcharge_total?: number
          tax_base?: number
          tenant_id?: string
          total?: number
          updated_at?: string
          vat_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_rectified_document_id_fkey"
            columns: ["rectified_document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_rectified_document_id_fkey"
            columns: ["rectified_document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_rectified_document_id_fkey"
            columns: ["rectified_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_rectified_document_id_fkey"
            columns: ["rectified_document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_rectified_document_id_fkey"
            columns: ["rectified_document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_rectified_document_id_fkey"
            columns: ["rectified_document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "document_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categories: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          position: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          position?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          position?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_tax_lines: {
        Row: {
          base: number
          created_at: string
          expense_id: string
          id: string
          surcharge_amount: number
          surcharge_rate: number
          tenant_id: string
          updated_at: string
          vat_amount: number
          vat_rate: number
        }
        Insert: {
          base: number
          created_at?: string
          expense_id: string
          id?: string
          surcharge_amount?: number
          surcharge_rate?: number
          tenant_id: string
          updated_at?: string
          vat_amount: number
          vat_rate: number
        }
        Update: {
          base?: number
          created_at?: string
          expense_id?: string
          id?: string
          surcharge_amount?: number
          surcharge_rate?: number
          tenant_id?: string
          updated_at?: string
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "expense_tax_lines_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expense_balances"
            referencedColumns: ["expense_id"]
          },
          {
            foreignKeyName: "expense_tax_lines_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_tax_lines_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "input_vat_facts"
            referencedColumns: ["expense_id"]
          },
          {
            foreignKeyName: "expense_tax_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          ai_extraction: Json | null
          ai_warnings: string[] | null
          attachment_path: string | null
          category_id: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          invoice_number: string | null
          irpf_amount: number
          irpf_rate: number
          issue_date: string | null
          legacy_id: number | null
          operation_date: string | null
          project_id: string | null
          source: string
          status: string
          supplier_id: string | null
          supplier_name: string | null
          supplier_nif: string | null
          surcharge_total: number
          tax_base: number
          tenant_id: string
          total: number
          updated_at: string
          vat_deductible: boolean
          vat_total: number
        }
        Insert: {
          ai_extraction?: Json | null
          ai_warnings?: string[] | null
          attachment_path?: string | null
          category_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          irpf_amount?: number
          irpf_rate?: number
          issue_date?: string | null
          legacy_id?: number | null
          operation_date?: string | null
          project_id?: string | null
          source?: string
          status?: string
          supplier_id?: string | null
          supplier_name?: string | null
          supplier_nif?: string | null
          surcharge_total?: number
          tax_base?: number
          tenant_id: string
          total?: number
          updated_at?: string
          vat_deductible?: boolean
          vat_total?: number
        }
        Update: {
          ai_extraction?: Json | null
          ai_warnings?: string[] | null
          attachment_path?: string | null
          category_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          irpf_amount?: number
          irpf_rate?: number
          issue_date?: string | null
          legacy_id?: number | null
          operation_date?: string | null
          project_id?: string | null
          source?: string
          status?: string
          supplier_id?: string | null
          supplier_name?: string | null
          supplier_nif?: string | null
          surcharge_total?: number
          tax_base?: number
          tenant_id?: string
          total?: number
          updated_at?: string
          vat_deductible?: boolean
          vat_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          amount: number
          created_at: string
          document_id: string
          id: string
          payment_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          document_id: string
          id?: string
          payment_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          document_id?: string
          id?: string
          payment_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["payment_id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payment_summaries"
            referencedColumns: ["payment_id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          document_id: string | null
          full_number: string | null
          id: string
          legacy_id: number | null
          method: string
          notes: string | null
          number: number | null
          payment_date: string
          pdf_path: string | null
          reference: string | null
          series_id: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          document_id?: string | null
          full_number?: string | null
          id?: string
          legacy_id?: number | null
          method?: string
          notes?: string | null
          number?: number | null
          payment_date?: string
          pdf_path?: string | null
          reference?: string | null
          series_id?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          document_id?: string | null
          full_number?: string | null
          id?: string
          legacy_id?: number | null
          method?: string
          notes?: string | null
          number?: number | null
          payment_date?: string
          pdf_path?: string | null
          reference?: string | null
          series_id?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "payments_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "document_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          active: boolean
          created_at: string
          id: string
          legacy_id: number | null
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          legacy_id?: number | null
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          legacy_id?: number | null
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          barcode: string | null
          category_id: string | null
          created_at: string
          description: string | null
          discount_pct: number
          id: string
          image_path: string | null
          legacy_id: number | null
          min_stock: number | null
          name: string
          sku: string | null
          supplier_id: string | null
          tenant_id: string
          unit: string | null
          unit_price: number
          updated_at: string
          vat_rate: number
        }
        Insert: {
          active?: boolean
          barcode?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          discount_pct?: number
          id?: string
          image_path?: string | null
          legacy_id?: number | null
          min_stock?: number | null
          name: string
          sku?: string | null
          supplier_id?: string | null
          tenant_id: string
          unit?: string | null
          unit_price?: number
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          active?: boolean
          barcode?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          discount_pct?: number
          id?: string
          image_path?: string | null
          legacy_id?: number | null
          min_stock?: number | null
          name?: string
          sku?: string | null
          supplier_id?: string | null
          tenant_id?: string
          unit?: string | null
          unit_price?: number
          updated_at?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      project_statuses: {
        Row: {
          color: string
          created_at: string
          id: string
          is_closed: boolean
          name: string
          position: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_closed?: boolean
          name: string
          position?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_closed?: boolean
          name?: string
          position?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_statuses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      project_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          done: boolean
          id: string
          legacy_id: number | null
          position: number
          project_id: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          done?: boolean
          id?: string
          legacy_id?: number | null
          position?: number
          project_id: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          done?: boolean
          id?: string
          legacy_id?: number | null
          position?: number
          project_id?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          customer_id: string | null
          description: string | null
          end_date: string | null
          id: string
          legacy_id: number | null
          name: string
          start_date: string | null
          status_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          legacy_id?: number | null
          name: string
          start_date?: string | null
          status_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          legacy_id?: number | null
          name?: string
          start_date?: string | null
          status_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "projects_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "project_statuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_plan_lines: {
        Row: {
          created_at: string
          description: string
          discount_pct: number
          id: string
          plan_id: string
          position: number
          product_id: string | null
          quantity: number
          tenant_id: string
          unit_price: number
          updated_at: string
          vat_rate: number
        }
        Insert: {
          created_at?: string
          description: string
          discount_pct?: number
          id?: string
          plan_id: string
          position?: number
          product_id?: string | null
          quantity?: number
          tenant_id: string
          unit_price?: number
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          created_at?: string
          description?: string
          discount_pct?: number
          id?: string
          plan_id?: string
          position?: number
          product_id?: string | null
          quantity?: number
          tenant_id?: string
          unit_price?: number
          updated_at?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "recurring_plan_lines_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "recurring_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_plan_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_plan_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_plans: {
        Row: {
          active: boolean
          created_at: string
          customer_id: string
          frequency: string
          id: string
          irpf_rate: number
          legacy_id: number | null
          next_run_date: string
          notes: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          customer_id: string
          frequency?: string
          id?: string
          irpf_rate?: number
          legacy_id?: number | null
          next_run_date: string
          notes?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          customer_id?: string
          frequency?: string
          id?: string
          irpf_rate?: number
          legacy_id?: number | null
          next_run_date?: string
          notes?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_plans_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "recurring_plans_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payment_allocations: {
        Row: {
          amount: number
          created_at: string
          expense_id: string
          id: string
          payment_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          expense_id: string
          id?: string
          payment_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          expense_id?: string
          id?: string
          payment_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payment_allocations_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expense_balances"
            referencedColumns: ["expense_id"]
          },
          {
            foreignKeyName: "supplier_payment_allocations_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_allocations_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "input_vat_facts"
            referencedColumns: ["expense_id"]
          },
          {
            foreignKeyName: "supplier_payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "supplier_payment_summaries"
            referencedColumns: ["payment_id"]
          },
          {
            foreignKeyName: "supplier_payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "supplier_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          full_number: string | null
          id: string
          method: string
          notes: string | null
          number: number | null
          payment_date: string
          reference: string | null
          series_id: string | null
          status: string
          supplier_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          full_number?: string | null
          id?: string
          method?: string
          notes?: string | null
          number?: number | null
          payment_date?: string
          reference?: string | null
          series_id?: string | null
          status?: string
          supplier_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          full_number?: string | null
          id?: string
          method?: string
          notes?: string | null
          number?: number | null
          payment_date?: string
          reference?: string | null
          series_id?: string | null
          status?: string
          supplier_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "document_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: boolean
          address_line: string | null
          city: string | null
          country: string
          country_code: string
          created_at: string
          email: string | null
          iban: string | null
          id: string
          legacy_id: number | null
          legal_name: string
          nif: string | null
          notes: string | null
          payment_terms_days: number | null
          phone: string | null
          postal_code: string | null
          province: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          address_line?: string | null
          city?: string | null
          country?: string
          country_code?: string
          created_at?: string
          email?: string | null
          iban?: string | null
          id?: string
          legacy_id?: number | null
          legal_name: string
          nif?: string | null
          notes?: string | null
          payment_terms_days?: number | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          address_line?: string | null
          city?: string | null
          country?: string
          country_code?: string
          created_at?: string
          email?: string | null
          iban?: string | null
          id?: string
          legacy_id?: number | null
          legal_name?: string
          nif?: string | null
          notes?: string | null
          payment_terms_days?: number | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_rates: {
        Row: {
          active: boolean
          id: string
          kind: string
          label: string
          rate: number
          sort_order: number
        }
        Insert: {
          active?: boolean
          id?: string
          kind: string
          label: string
          rate: number
          sort_order?: number
        }
        Update: {
          active?: boolean
          id?: string
          kind?: string
          label?: string
          rate?: number
          sort_order?: number
        }
        Relationships: []
      }
      tenant_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          role: string
          status: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          status?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          address_line: string | null
          brand_color: string | null
          city: string | null
          country: string
          country_code: string
          created_at: string
          created_by: string | null
          currency: string
          default_irpf_rate: number
          default_payment_terms_days: number
          default_vat_rate: number
          delivery_note_valued: boolean
          document_footer: string | null
          email: string | null
          entity_type: string
          id: string
          legacy_company_id: number | null
          legal_name: string
          logo_path: string | null
          nif: string
          phone: string | null
          postal_code: string | null
          province: string | null
          simplified_invoice_limit: number
          tax_advisor_nif: string | null
          trade_name: string | null
          updated_at: string
          verifactu_installation_number: string | null
        }
        Insert: {
          address_line?: string | null
          brand_color?: string | null
          city?: string | null
          country?: string
          country_code?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          default_irpf_rate?: number
          default_payment_terms_days?: number
          default_vat_rate?: number
          delivery_note_valued?: boolean
          document_footer?: string | null
          email?: string | null
          entity_type?: string
          id?: string
          legacy_company_id?: number | null
          legal_name: string
          logo_path?: string | null
          nif: string
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          simplified_invoice_limit?: number
          tax_advisor_nif?: string | null
          trade_name?: string | null
          updated_at?: string
          verifactu_installation_number?: string | null
        }
        Update: {
          address_line?: string | null
          brand_color?: string | null
          city?: string | null
          country?: string
          country_code?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          default_irpf_rate?: number
          default_payment_terms_days?: number
          default_vat_rate?: number
          delivery_note_valued?: boolean
          document_footer?: string | null
          email?: string | null
          entity_type?: string
          id?: string
          legacy_company_id?: number | null
          legal_name?: string
          logo_path?: string | null
          nif?: string
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          simplified_invoice_limit?: number
          tax_advisor_nif?: string | null
          trade_name?: string | null
          updated_at?: string
          verifactu_installation_number?: string | null
        }
        Relationships: []
      }
      verifactu_records: {
        Row: {
          aeat_csv: string | null
          aeat_response: string | null
          created_at: string
          document_id: string
          generated_at: string
          hash: string
          id: string
          invoice_date: string
          invoice_number: string
          invoice_type: string
          issuer_nif: string
          previous_hash: string | null
          previous_record_id: string | null
          qr_url: string | null
          record_type: string
          sent_at: string | null
          sequence: number
          submission_status: string
          tenant_id: string
          total: number
          vat_total: number
          xml: string | null
        }
        Insert: {
          aeat_csv?: string | null
          aeat_response?: string | null
          created_at?: string
          document_id: string
          generated_at: string
          hash: string
          id?: string
          invoice_date: string
          invoice_number: string
          invoice_type: string
          issuer_nif: string
          previous_hash?: string | null
          previous_record_id?: string | null
          qr_url?: string | null
          record_type: string
          sent_at?: string | null
          sequence: number
          submission_status?: string
          tenant_id: string
          total: number
          vat_total: number
          xml?: string | null
        }
        Update: {
          aeat_csv?: string | null
          aeat_response?: string | null
          created_at?: string
          document_id?: string
          generated_at?: string
          hash?: string
          id?: string
          invoice_date?: string
          invoice_number?: string
          invoice_type?: string
          issuer_nif?: string
          previous_hash?: string | null
          previous_record_id?: string | null
          qr_url?: string | null
          record_type?: string
          sent_at?: string | null
          sequence?: number
          submission_status?: string
          tenant_id?: string
          total?: number
          vat_total?: number
          xml?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verifactu_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "verifactu_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "verifactu_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verifactu_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "verifactu_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "verifactu_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "verifactu_records_previous_record_id_fkey"
            columns: ["previous_record_id"]
            isOneToOne: false
            referencedRelation: "verifactu_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verifactu_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      collection_facts: {
        Row: {
          allocation_id: string | null
          amount: number | null
          customer_id: string | null
          days_late: number | null
          days_to_pay: number | null
          document_id: string | null
          due_date: string | null
          invoice_number: string | null
          is_legacy: boolean | null
          issue_date: string | null
          method: string | null
          month: number | null
          payment_date: string | null
          payment_id: string | null
          quarter: number | null
          receipt_number: string | null
          tenant_id: string | null
          year: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          customer_id: string | null
          invoiced: number | null
          last_invoice_date: string | null
          last_payment_date: string | null
          legal_name: string | null
          nif: string | null
          overdue: number | null
          paid: number | null
          tenant_id: string | null
          unapplied: number | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_balances: {
        Row: {
          balance: number | null
          customer_id: string | null
          document_id: string | null
          due_date: string | null
          full_number: string | null
          invoice_type: string | null
          issue_date: string | null
          legacy_table: string | null
          paid: number | null
          payment_status: string | null
          rectified: number | null
          tenant_id: string | null
          total: number | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_conversions: {
        Row: {
          converted_count: number | null
          document_id: string | null
          invoiced: boolean | null
          target_numbers: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_links_from_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
        ]
      }
      document_tax_breakdown: {
        Row: {
          base: number | null
          document_id: string | null
          surcharge_amount: number | null
          surcharge_rate: number | null
          vat_amount: number | null
          vat_rate: number | null
        }
        Relationships: [
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "collection_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_balances"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "product_sales_facts"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "receivables_open"
            referencedColumns: ["document_id"]
          },
          {
            foreignKeyName: "document_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales_facts"
            referencedColumns: ["document_id"]
          },
        ]
      }
      expense_balances: {
        Row: {
          balance: number | null
          due_date: string | null
          expense_id: string | null
          invoice_number: string | null
          issue_date: string | null
          paid: number | null
          payment_status: string | null
          supplier_id: string | null
          supplier_name: string | null
          tenant_id: string | null
          total: number | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      input_vat_facts: {
        Row: {
          base: number | null
          category_id: string | null
          expense_id: string | null
          invoice_number: string | null
          irpf_amount: number | null
          issue_date: string | null
          line_id: string | null
          month: number | null
          quarter: number | null
          supplier_id: string | null
          supplier_name: string | null
          supplier_nif: string | null
          surcharge_amount: number | null
          surcharge_rate: number | null
          tenant_id: string | null
          total: number | null
          vat_amount: number | null
          vat_deductible: boolean | null
          vat_rate: number | null
          year: number | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_summaries: {
        Row: {
          amount: number | null
          applied: number | null
          customer_id: string | null
          full_number: string | null
          method: string | null
          payment_date: string | null
          payment_id: string | null
          status: string | null
          tenant_id: string | null
          unapplied: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sales_facts: {
        Row: {
          doc_type: string | null
          document_id: string | null
          is_legacy: boolean | null
          issue_date: string | null
          line_base: number | null
          line_id: string | null
          month: number | null
          product_id: string | null
          product_name: string | null
          quantity: number | null
          quarter: number | null
          tenant_id: string | null
          year: number | null
        }
        Relationships: [
          {
            foreignKeyName: "document_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      receivables_open: {
        Row: {
          balance: number | null
          bucket: string | null
          customer_id: string | null
          customer_name: string | null
          days_overdue: number | null
          document_id: string | null
          due_date: string | null
          full_number: string | null
          is_legacy: boolean | null
          issue_date: string | null
          tenant_id: string | null
          total: number | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_facts: {
        Row: {
          customer_id: string | null
          customer_name: string | null
          customer_nif: string | null
          doc_type: string | null
          document_id: string | null
          full_number: string | null
          invoice_type: string | null
          irpf_amount: number | null
          irpf_rate: number | null
          is_legacy: boolean | null
          issue_date: string | null
          month: number | null
          operation_date: string | null
          quarter: number | null
          surcharge_total: number | null
          tax_base: number | null
          tenant_id: string | null
          total: number | null
          vat_total: number | null
          year: number | null
        }
        Insert: {
          customer_id?: string | null
          customer_name?: never
          customer_nif?: string | null
          doc_type?: string | null
          document_id?: string | null
          full_number?: string | null
          invoice_type?: string | null
          irpf_amount?: number | null
          irpf_rate?: number | null
          is_legacy?: never
          issue_date?: string | null
          month?: never
          operation_date?: string | null
          quarter?: never
          surcharge_total?: number | null
          tax_base?: number | null
          tenant_id?: string | null
          total?: number | null
          vat_total?: number | null
          year?: never
        }
        Update: {
          customer_id?: string | null
          customer_name?: never
          customer_nif?: string | null
          doc_type?: string | null
          document_id?: string | null
          full_number?: string | null
          invoice_type?: string | null
          irpf_amount?: number | null
          irpf_rate?: number | null
          is_legacy?: never
          issue_date?: string | null
          month?: never
          operation_date?: string | null
          quarter?: never
          surcharge_total?: number | null
          tax_base?: number | null
          tenant_id?: string | null
          total?: number | null
          vat_total?: number | null
          year?: never
        }
        Relationships: [
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          invoiced: number | null
          last_expense_date: string | null
          last_payment_date: string | null
          legal_name: string | null
          nif: string | null
          overdue: number | null
          paid: number | null
          supplier_id: string | null
          tenant_id: string | null
          unapplied: number | null
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payment_summaries: {
        Row: {
          amount: number | null
          applied: number | null
          full_number: string | null
          method: string | null
          payment_date: string | null
          payment_id: string | null
          status: string | null
          supplier_id: string | null
          tenant_id: string | null
          unapplied: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      vat_facts: {
        Row: {
          base: number | null
          customer_name: string | null
          customer_nif: string | null
          doc_type: string | null
          document_id: string | null
          full_number: string | null
          invoice_type: string | null
          is_legacy: boolean | null
          issue_date: string | null
          month: number | null
          quarter: number | null
          rate_estimated: boolean | null
          surcharge_amount: number | null
          surcharge_rate: number | null
          tenant_id: string | null
          vat_amount: number | null
          vat_rate: number | null
          year: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      cancel_payment: {
        Args: { p_payment_id: string; p_reason: string }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          document_id: string | null
          full_number: string | null
          id: string
          legacy_id: number | null
          method: string
          notes: string | null
          number: number | null
          payment_date: string
          pdf_path: string | null
          reference: string | null
          series_id: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_supplier_payment: {
        Args: { p_payment_id: string; p_reason: string }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          full_number: string | null
          id: string
          method: string
          notes: string | null
          number: number | null
          payment_date: string
          reference: string | null
          series_id: string | null
          status: string
          supplier_id: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "supplier_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_expense: {
        Args: { p_expense_id: string }
        Returns: {
          ai_extraction: Json | null
          ai_warnings: string[] | null
          attachment_path: string | null
          category_id: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          invoice_number: string | null
          irpf_amount: number
          irpf_rate: number
          issue_date: string | null
          legacy_id: number | null
          operation_date: string | null
          project_id: string | null
          source: string
          status: string
          supplier_id: string | null
          supplier_name: string | null
          supplier_nif: string | null
          surcharge_total: number
          tax_base: number
          tenant_id: string
          total: number
          updated_at: string
          vat_deductible: boolean
          vat_total: number
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_tenant: {
        Args: { p_entity_type?: string; p_legal_name: string; p_nif: string }
        Returns: string
      }
      customer_statement: {
        Args: { p_customer: string; p_from?: string; p_to?: string }
        Returns: {
          balance: number
          credit: number
          debit: number
          description: string
          document_id: string
          movement_date: string
          number: string
          payment_id: string
          row_type: string
          sort_key: number
        }[]
      }
      issue_document: {
        Args: {
          p_document_id: string
          p_issue_date?: string
          p_series_code?: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          customer_address: string | null
          customer_city: string | null
          customer_country: string | null
          customer_country_code: string | null
          customer_email: string | null
          customer_id: string | null
          customer_name: string | null
          customer_nif: string | null
          customer_postal_code: string | null
          customer_province: string | null
          discount_pct: number
          doc_type: string
          due_date: string | null
          full_number: string | null
          id: string
          invoice_type: string | null
          irpf_amount: number
          irpf_rate: number
          issue_date: string | null
          issued_at: string | null
          issued_by: string | null
          legacy_id: number | null
          legacy_table: string | null
          notes: string | null
          number: number | null
          operation_date: string | null
          pdf_path: string | null
          project_id: string | null
          rectification_reason: string | null
          rectification_type: string | null
          rectified_document_id: string | null
          sent_at: string | null
          series_id: string | null
          source_document_id: string | null
          status: string
          surcharge_total: number
          tax_base: number
          tenant_id: string
          total: number
          updated_at: string
          vat_total: number
        }
        SetofOptions: {
          from: "*"
          to: "documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_payment: {
        Args: {
          p_allocations?: Json
          p_amount: number
          p_customer: string
          p_method: string
          p_notes?: string
          p_payment_date: string
          p_reference?: string
          p_tenant: string
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          document_id: string | null
          full_number: string | null
          id: string
          legacy_id: number | null
          method: string
          notes: string | null
          number: number | null
          payment_date: string
          pdf_path: string | null
          reference: string | null
          series_id: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_supplier_payment: {
        Args: {
          p_allocations?: Json
          p_amount: number
          p_method: string
          p_notes?: string
          p_payment_date: string
          p_reference?: string
          p_supplier: string
          p_tenant: string
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          full_number: string | null
          id: string
          method: string
          notes: string | null
          number: number | null
          payment_date: string
          reference: string | null
          series_id: string | null
          status: string
          supplier_id: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "supplier_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reopen_expense: {
        Args: { p_expense_id: string }
        Returns: {
          ai_extraction: Json | null
          ai_warnings: string[] | null
          attachment_path: string | null
          category_id: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          invoice_number: string | null
          irpf_amount: number
          irpf_rate: number
          issue_date: string | null
          legacy_id: number | null
          operation_date: string | null
          project_id: string | null
          source: string
          status: string
          supplier_id: string | null
          supplier_name: string | null
          supplier_nif: string | null
          surcharge_total: number
          tax_base: number
          tenant_id: string
          total: number
          updated_at: string
          vat_deductible: boolean
          vat_total: number
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      supplier_statement: {
        Args: { p_from?: string; p_supplier: string; p_to?: string }
        Returns: {
          balance: number
          description: string
          expense_id: string
          invoice_amount: number
          movement_date: string
          number: string
          payment_amount: number
          payment_id: string
          row_type: string
          sort_key: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  app: {
    Enums: {},
  },
} as const
