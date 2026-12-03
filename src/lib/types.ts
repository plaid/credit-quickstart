export interface ApplicantFormData {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  email: string;
  phoneNumber: string;
  address: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
  };
  ssn?: string;
  homeLending?: boolean;
  gseSharing?: boolean;
  enabledProducts?: string[];
}

export interface BaseReportOwner {
  names: string[];
  emails: { data: string; type: string }[];
  phone_numbers: { data: string; type: string }[];
  addresses: {
    data: {
      street: string | null;
      city: string | null;
      region: string | null;
      postal_code: string | null;
      country: string | null;
    };
    primary: boolean;
  }[];
}

export interface BaseReportTransaction {
  transaction_id: string;
  date: string;
  original_description?: string;
  amount: number;
  merchant_name?: string | null;
  pending?: boolean;
  credit_category?: {
    primary: string;
    detailed?: string;
  } | null;
}

export interface BaseReportAccount {
  account_id: string;
  name: string;
  official_name?: string | null;
  mask?: string | null;
  type: string;
  subtype?: string | null;
  days_available?: number;
  ownership_type?: string | null;
  balances: {
    available?: number | null;
    current?: number | null;
    limit?: number | null;
  };
  owners?: BaseReportOwner[];
  transactions?: BaseReportTransaction[];
}

export interface CraReportItem<Account> {
  institution_id: string;
  institution_name: string;
  item_id: string;
  date_last_updated?: string;
  accounts: Account[];
}

export interface CraProductError {
  error_type?: string;
  error_code: string;
  error_message?: string;
}

// Fields every entry in /cra/report/get's report.products array has.
interface CraProduct<Name extends string> {
  product: Name;
  version: string;
  errors?: (CraProductError | null)[];
  metadata?: {
    generated_time?: string;
    days_requested?: number;
  } | null;
}

export type BaseReportData = CraProduct<"cra_base_report"> & {
  items?: CraReportItem<BaseReportAccount>[];
};

export interface IncomeAmounts {
  gross_income?: number | null;
  net_income?: number | null;
}

export interface IncomeMetrics {
  current?: { monthly?: IncomeAmounts; annual?: IncomeAmounts };
  projected?: { monthly?: IncomeAmounts; annual?: IncomeAmounts };
  iso_currency_code?: string | null;
}

export interface IncomeStream {
  income_stream_id: string;
  description: string;
  start_date?: string;
  end_date?: string;
  income_metrics?: IncomeMetrics;
  insights?: {
    income_category?: { primary: string; secondary?: string | null } | null;
    income_provider?: { name?: string | null } | null;
    pay_frequency?: string | null;
    status?: string | null;
  };
  transactions?: unknown[];
}

export type IncomeInsightsData = CraProduct<"cra_income_insights"> & {
  attributes?: {
    income_streams?: IncomeStream[];
    user_summary?: { income_metrics?: IncomeMetrics[] };
  };
};

export type NetworkInsightsData = CraProduct<"cra_network_insights"> & {
  attributes?: Record<string, unknown>;
};

export type CashflowInsightsData = CraProduct<"cra_cashflow_insights"> & {
  attributes?: Record<string, unknown>;
};

export type LendScoreData = CraProduct<"cra_lend_score"> & {
  scores?: Array<{
    variant: string;
    score: number | null;
    reason_codes?: string[];
    error_code?: string | null;
  }>;
};

export interface VoaAmountField {
  amount: number;
  iso_currency_code: string | null;
  unofficial_currency_code?: string | null;
}

export interface EmploymentRefreshTransaction {
  transaction_id: string;
  original_description: string;
  date: string;
  pending: boolean;
}

// cra_home_lending_voa returns a VOA or an Employment Refresh, depending on the
// report_format the report was created with.
export type HomeLendingVoaData<Account = BaseReportAccount> = CraProduct<"cra_home_lending_voa"> & {
  gse_reference_id?: string | null;
  items?: CraReportItem<Account>[];
  attributes?: {
    total_inflow_amount?: VoaAmountField | null;
    total_outflow_amount?: VoaAmountField | null;
  };
  metadata?: {
    generated_time?: string;
    days_requested?: number;
    report_format?: "VOA" | "EMPLOYMENT_REFRESH";
  } | null;
};

export type EmploymentRefreshAccount = Omit<BaseReportAccount, "transactions" | "balances"> & {
  transactions: EmploymentRefreshTransaction[];
};

export interface HomeLendingData {
  voa: HomeLendingVoaData | null;
  employmentRefresh: HomeLendingVoaData<EmploymentRefreshAccount> | null;
}

export type CraReportProduct =
  | BaseReportData
  | IncomeInsightsData
  | NetworkInsightsData
  | CashflowInsightsData
  | LendScoreData
  | HomeLendingVoaData;

export interface CraReportResponse {
  report: {
    report_id: string;
    client_report_id?: string | null;
    products: CraReportProduct[];
  };
  warnings?: Array<{ warning_code: string; warning_type?: string }>;
}
