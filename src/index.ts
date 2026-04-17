#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { PohodaClient } from './client.js';
import dotenv from 'dotenv';

dotenv.config();

const POHODA_URL = process.env.POHODA_URL || 'http://localhost:444';
const POHODA_ICO = process.env.POHODA_ICO || '';
const POHODA_USERNAME = process.env.POHODA_USERNAME || '';
const POHODA_PASSWORD = process.env.POHODA_PASSWORD || '';

if (!POHODA_ICO) {
  console.error('Error: POHODA_ICO environment variable is required');
  process.exit(1);
}

const client = new PohodaClient(POHODA_URL, POHODA_ICO, POHODA_USERNAME, POHODA_PASSWORD);

const server = new Server(
  {
    name: 'pohoda-mserver',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'pohoda_status',
      description: 'Check Pohoda mServer status and connectivity.',
      inputSchema: {
        type: 'object',
        properties: {
          companyDetail: { type: 'boolean', description: 'Whether to include company details in status' },
        },
      },
    },
    {
      name: 'pohoda_list',
      description: 'List records from a Pohoda agenda with optional filtering.',
      inputSchema: {
        type: 'object',
        properties: {
          agenda: { 
            type: 'string', 
            description: 'Agenda to list (invoice, addressbook, stock, order, voucher, bank, contract, intDoc, offer, enquiry, vydejka, prijemka, prodejka, prevodka, vyroba, accountancy, store, bankAccount, cashRegister, numericalSeries, centre, activity)' 
          },
          invoiceType: { type: 'string', description: 'Required for invoice agenda: issuedInvoice or receivedInvoice' },
          id: { type: 'integer', description: 'Filter by record ID' },
          dateFrom: { type: 'string', description: 'Filter documents from date (YYYY-MM-DD)' },
          dateTill: { type: 'string', description: 'Filter documents to date (YYYY-MM-DD)' },
          company: { type: 'string', description: 'Filter by company name' },
          ico: { type: 'string', description: 'Filter by company ICO' },
          number: { type: 'string', description: 'Filter by document number' },
          lastChanges: { type: 'string', description: 'Export records changed since (YYYY-MM-DDThh:mm:ss)' },
          code: { type: 'string', description: 'Filter stock by code' },
          name: { type: 'string', description: 'Filter stock by name' },
          EAN: { type: 'string', description: 'Filter stock by EAN barcode' },
          storage: { type: 'string', description: 'Filter stock by storage path (e.g. "ZBOZI/Elektro")' },
        },
        required: ['agenda'],
      },
    },
    {
      name: 'pohoda_create_invoice',
      description: 'Create a new issued, received invoice or issued corrective tax in Pohoda.',
      inputSchema: {
        type: 'object',
        properties: {
          type: { type: 'string', description: 'issuedInvoice, receivedInvoice or issuedCorrectiveTax', enum: ['issuedInvoice', 'receivedInvoice','issuedCorrectiveTax'] },
          partnerName: { type: 'string', description: 'Company/person name' },
          date: { type: 'string', description: 'Invoice date (YYYY-MM-DD)' },
          items: { 
            type: 'array', 
            description: 'Array of items',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: 'string' },
                unitPrice: { type: 'number' },
                vatRate: { type: 'string', enum: ['none', 'low', 'high'] },
                stockCode: { type: 'string' },
              },
              required: ['text'],
            }
          },
          partnerIco: { type: 'string' },
          partnerStreet: { type: 'string' },
          partnerCity: { type: 'string' },
          partnerZip: { type: 'string' },
          partnerId: { type: 'integer', description: 'Address book ID' },
          text: { type: 'string' },
          symVar: { type: 'string' },
          dateDue: { type: 'string' },
          dateTax: { type: 'string' },
          dateAccounting: { type: 'string' },
          paymentType: { type: 'string' },
          accountIds: { type: 'string' },
          accounting: { type: 'string' },
          classificationVAT: { type: 'string' },
          centre: { type: 'string' },
          activity: { type: 'string' },
          contract: { type: 'string' },
          currency: { type: 'string' },
          currencyRate: { type: 'number' },
          note: { type: 'string' },
          intNote: { type: 'string' },
        },
        required: ['type'],
      },
    },
    {
      name: 'pohoda_create_address',
      description: 'Create a new address book entry in Pohoda.',
      inputSchema: {
        type: 'object',
        properties: {
          company: { type: 'string' },
          ico: { type: 'string' },
          dic: { type: 'string' },
          street: { type: 'string' },
          city: { type: 'string' },
          zip: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string' },
        },
        required: ['company'],
      },
    },
    {
      name: 'pohoda_create_stock',
      description: 'Create a new stock/inventory item in Pohoda.',
      inputSchema: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          name: { type: 'string' },
          sellingPrice: { type: 'number' },
          unit: { type: 'string' },
          storage: { type: 'string' },
          vatRate: { type: 'string', enum: ['none', 'low', 'high'] },
          purchasingPrice: { type: 'number' },
          EAN: { type: 'string' },
          PLU: { type: 'integer' },
          isSales: { type: 'boolean' },
          isInternet: { type: 'boolean' },
          description: { type: 'string' },
          description2: { type: 'string' },
          limitMin: { type: 'number' },
          limitMax: { type: 'number' },
          mass: { type: 'number' },
          supplierId: { type: 'integer' },
          guarantee: { type: 'integer' },
          guaranteeType: { type: 'string', enum: ['year', 'month'] },
          shortName: { type: 'string' },
          nameComplement: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['code', 'name', 'sellingPrice'],
      },
    },
    {
      name: 'pohoda_create_order',
      description: 'Create a new order in Pohoda.',
      inputSchema: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['receivedOrder', 'issuedOrder'] },
          partnerName: { type: 'string' },
          date: { type: 'string' },
          items: { 
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: 'string' },
                unitPrice: { type: 'number' },
                vatRate: { type: 'string', enum: ['none', 'low', 'high'] },
              },
              required: ['text'],
            }
          },
          partnerIco: { type: 'string' },
        },
        required: ['type', 'partnerName', 'date', 'items'],
      },
    },
    {
      name: 'pohoda_print',
      description: 'Print a record from Pohoda to PDF or printer.',
      inputSchema: {
        type: 'object',
        properties: {
          agenda: { type: 'string' },
          recordId: { type: 'integer' },
          reportId: { type: 'integer' },
          pdfPath: { type: 'string' },
          pdfBase64: { type: 'boolean' },
          printer: { type: 'string' },
          copies: { type: 'integer' },
          emailTo: { type: 'string' },
          emailSubject: { type: 'string' },
          emailBody: { type: 'string' },
        },
        required: ['agenda', 'recordId', 'reportId'],
      },
    },
    {
      name: 'pohoda_raw_xml',
      description: 'Send raw XML to Pohoda mServer.',
      inputSchema: {
        type: 'object',
        properties: {
          xml: { type: 'string', description: 'Raw XML content for the dataPackItem' },
          note: { type: 'string' },
        },
        required: ['xml'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'pohoda_status': {
        const result = await client.getStatus(Boolean(args?.companyDetail));
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'pohoda_list': {
        const { agenda, invoiceType, ...filter } = args as any;
        const result = await client.listRecords(agenda, filter, invoiceType);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'pohoda_create_invoice': {
        const { type, items, ...header } = args as any;
        const result = await client.createInvoice({ type, ...header }, items || []);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'pohoda_create_address': {
        const result = await client.createAddress(args);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'pohoda_create_stock': {
        const result = await client.createStock(args);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'pohoda_create_order': {
        const { type, items, ...header } = args as any;
        const result = await client.createOrder({ type, ...header }, items || []);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'pohoda_print': {
        const result = await client.printRecord(args);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'pohoda_raw_xml': {
        const { xml, note } = args as any;
        const result = await client.sendRawXml(xml, note);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [{ type: 'text', text: `Error: ${error.message}` }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Pohoda MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error in main():', error);
  process.exit(1);
});
