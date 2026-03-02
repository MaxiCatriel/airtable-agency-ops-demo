export type AirtableFields = Record<string, unknown>;

export interface AirtableRecord<TFields extends AirtableFields = AirtableFields> {
  id: string;
  createdTime: string;
  fields: TFields;
}

export interface ListRecordsResponse<TFields extends AirtableFields = AirtableFields> {
  records: AirtableRecord<TFields>[];
  offset?: string;
}

export interface CreateRecordsResponse<TFields extends AirtableFields = AirtableFields> {
  records: AirtableRecord<TFields>[];
}

export interface AirtableTableField {
  id: string;
  name: string;
  type: string;
}

export interface AirtableTable {
  id: string;
  name: string;
  primaryFieldId: string;
  fields: AirtableTableField[];
}

export interface MetaTablesResponse {
  tables: AirtableTable[];
}

export interface ListRecordsOptions {
  maxRecords?: number;
  pageSize?: number;
  view?: string;
  filterByFormula?: string;
  fields?: string[];
}

export interface UpdateRecordPayload<TFields extends AirtableFields = AirtableFields> {
  id: string;
  fields: Partial<TFields>;
}
