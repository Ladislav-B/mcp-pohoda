import axios from 'axios';
import { XmlUtils, PohodaResponse } from './xml.js';

export interface AgendaConfig {
  listPrefix: string;
  listXsd: string;
  listRequest: string;
  requestTag: string;
  versionAttr?: string;
}

export const AGENDA_CONFIG: Record<string, AgendaConfig> = {
  stock: { listPrefix: 'lStk', listXsd: 'list_stock.xsd', listRequest: 'listStockRequest', requestTag: 'requestStock' },
  invoice: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listInvoiceRequest', requestTag: 'requestInvoice' },
  addressbook: { listPrefix: 'lAdb', listXsd: 'list_addBook.xsd', listRequest: 'listAddressBookRequest', requestTag: 'requestAddressBook', versionAttr: 'addressBookVersion' },
  order: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listOrderRequest', requestTag: 'requestOrder' },
  voucher: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listVoucherRequest', requestTag: 'requestVoucher' },
  bank: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listBankRequest', requestTag: 'requestBank' },
  contract: { listPrefix: 'lCon', listXsd: 'list_contract.xsd', listRequest: 'listContractRequest', requestTag: 'requestContract' },
  intDoc: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listIntDocRequest', requestTag: 'requestIntDoc' },
  offer: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listOfferRequest', requestTag: 'requestOffer' },
  enquiry: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listEnquiryRequest', requestTag: 'requestEnquiry' },
  vydejka: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listVydejkaRequest', requestTag: 'requestVydejka' },
  prijemka: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listPrijemkaRequest', requestTag: 'requestPrijemka' },
  prodejka: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listProdejkaRequest', requestTag: 'requestProdejka' },
  prevodka: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listPrevodkaRequest', requestTag: 'requestPrevodka' },
  vyroba: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listVyrobaRequest', requestTag: 'requestVyroba' },
  accountancy: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listAccountancyRequest', requestTag: 'requestAccountancy' },
  store: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listStoreRequest', requestTag: 'requestStore' },
  bankAccount: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listBankAccountRequest', requestTag: 'requestBankAccount', versionAttr: 'bankAccountVersion' },
  cashRegister: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listCashRegisterRequest', requestTag: 'requestCashRegister', versionAttr: 'cashRegisterVersion' },
  numericalSeries: { listPrefix: 'lst', listXsd: 'list.xsd', listRequest: 'listNumericalSeriesRequest', requestTag: 'requestNumericalSeries', versionAttr: 'numericalSeriesVersion' },
  centre: { listPrefix: 'lCen', listXsd: 'list_centre.xsd', listRequest: 'listCentreRequest', requestTag: 'requestCentre' },
  activity: { listPrefix: 'lAcv', listXsd: 'list_activity.xsd', listRequest: 'listActivityRequest', requestTag: 'requestActivity' },
};

export class PohodaClient {
  private url: string;
  private authHeader: string;
  private xmlUtils: XmlUtils;

  constructor(
    url: string,
    private ico: string,
    username: string,
    password: string,
    private application: string = 'MCP Server'
  ) {
    this.url = url.replace(/\/$/, '');
    const auth = Buffer.from(`${username}:${password}`).toString('base64');
    this.authHeader = `Basic ${auth}`;
    this.xmlUtils = new XmlUtils();
  }

  async getStatus(companyDetail: boolean = false): Promise<any> {
    const url = `${this.url}/status${companyDetail ? '?companyDetail' : ''}`;
    const headers: any = {};
    if (companyDetail) {
      headers['STW-Authorization'] = this.authHeader;
    }

    try {
      const response = await axios.get(url, { headers, responseType: 'arraybuffer' });
      const xmlUtils = new XmlUtils(); // Use a fresh one for status as it might not be a dataPack
      // status response is simple XML, not a dataPack
      const parser = (xmlUtils as any).parser;
      const obj = parser.parse(response.data.toString());
      
      return {
        status: obj.status || 'unknown',
        server: obj.server || '',
        processing: obj.processing || '',
        company: obj.companyDetail?.company || '',
        databaseName: obj.companyDetail?.databaseName || '',
        year: obj.companyDetail?.year || '',
      };
    } catch (error: any) {
      return { message: error.response?.data?.toString() || error.message };
    }
  }

  async listRecords(agenda: string, filter: any = {}, subType: string = ''): Promise<PohodaResponse> {
    const config = AGENDA_CONFIG[agenda];
    if (!config) {
      throw new Error(`Unknown agenda: ${agenda}. Supported: ${Object.keys(AGENDA_CONFIG).join(', ')}`);
    }

    const versionAttr = config.versionAttr || `${agenda}Version`;
    const requestTag = `${config.listPrefix}:${config.listRequest}`;
    const innerTag = `${config.listPrefix}:${config.requestTag}`;

    const filterData = this.buildFilterData(filter);
    const inner: any = {};
    if (Object.keys(filterData).length > 0) {
      inner[innerTag] = { 'ftr:filter': filterData };
    } else {
      inner[innerTag] = {};
    }

    const rootAttrs: any = { [`@${versionAttr}`]: '2.0' };
    if (subType) {
      rootAttrs[`@${agenda}Type`] = subType;
    }

    return this.send(requestTag, '2.0', inner, `List ${agenda}`, rootAttrs);
  }

  async createInvoice(header: any, items: any[] = []): Promise<PohodaResponse> {
    const type = header.type === 'receivedInvoice' ? 'receivedInvoice' : (header.type === 'issuedCorrectiveTax' ? 'issuedCorrectiveTax' : 'issuedInvoice');
    const currency = header.currency || '';

    const invoiceHeader: any = {
      'inv:invoiceType': type,
      'inv:symVar': header.symVar,
      'inv:date': header.date,
      'inv:dateTax': header.dateTax,
      'inv:dateAccounting': header.dateAccounting,
      'inv:dateDue': header.dateDue,
      'inv:accounting': this.ids(header.accounting),
      'inv:classificationVAT': header.classificationVAT ? { 'typ:classificationVATType': header.classificationVAT } : undefined,
      'inv:text': header.text,
      'inv:partnerIdentity': this.buildPartnerIdentity(header),
      'inv:paymentType': this.buildPaymentType(header.paymentType),
      'inv:account': this.ids(header.accountIds),
      'inv:note': header.note,
      'inv:intNote': header.intNote,
      'inv:centre': this.ids(header.centre),
      'inv:activity': this.ids(header.activity),
      'inv:contract': this.ids(header.contract),
    };

    const invoiceItems = items.map(item => {
      const priceElement = currency
        ? { 'inv:foreignCurrency': { 'typ:unitPrice': Number(item.unitPrice || 0) } }
        : { 'inv:homeCurrency': { 'typ:unitPrice': Number(item.unitPrice || 0) } };

      return {
        'inv:text': item.text || '',
        'inv:quantity': Number(item.quantity || 1),
        'inv:unit': item.unit,
        'inv:rateVAT': item.vatRate || 'high',
        ...priceElement,
        'inv:stockItem': item.stockCode ? { 'typ:stockItem': { 'typ:ids': item.stockCode } } : undefined,
      };
    });

    const data: any = { 'inv:invoiceHeader': invoiceHeader };
    if (invoiceItems.length > 0) {
      data['inv:invoiceDetail'] = {
        'inv:invoiceItem': invoiceItems
      };
    }
    if (currency) {
      data['inv:invoiceSummary'] = {
        'inv:foreignCurrency': {
          'typ:currency': { 'typ:ids': currency },
          'typ:rate': Number(header.currencyRate || 0) || 1,
          'typ:amount': 1,
        },
      };
    }

    return this.send('inv:invoice', '2.0', data, 'Create invoice');
  }

  async createAddress(data: any): Promise<PohodaResponse> {
    const addressbookHeader = {
      'adb:identity': {
        'typ:address': {
          'typ:company': data.company,
          'typ:ico': data.ico,
          'typ:dic': data.dic,
          'typ:street': data.street,
          'typ:city': data.city,
          'typ:zip': data.zip,
        }
      },
      'adb:phone': data.phone,
      'adb:email': data.email,
    };

    return this.send('adb:addressbook', '2.0', { 'adb:addressbookHeader': addressbookHeader }, 'Create address');
  }

  async createStock(data: any): Promise<PohodaResponse> {
    const vatRate = data.vatRate || 'high';
    const header = {
      'stk:stockType': 'card',
      'stk:code': data.code,
      'stk:EAN': data.EAN,
      'stk:PLU': data.PLU || undefined,
      'stk:isSales': data.isSales ?? true,
      'stk:isInternet': data.isInternet ?? false,
      'stk:name': data.name,
      'stk:nameComplement': data.nameComplement,
      'stk:unit': data.unit || 'ks',
      'stk:storage': this.ids(data.storage),
      'stk:sellingRateVAT': vatRate,
      'stk:purchasingRateVAT': vatRate,
      'stk:purchasingPrice': data.purchasingPrice > 0 ? Number(data.purchasingPrice) : undefined,
      'stk:sellingPrice': Number(data.sellingPrice),
      'stk:limitMin': data.limitMin > 0 ? Number(data.limitMin) : undefined,
      'stk:limitMax': data.limitMax > 0 ? Number(data.limitMax) : undefined,
      'stk:mass': data.mass > 0 ? Number(data.mass) : undefined,
      'stk:supplier': data.supplierId > 0 ? { 'typ:id': Number(data.supplierId) } : undefined,
      'stk:shortName': data.shortName,
      'stk:guaranteeType': data.guarantee > 0 ? (data.guaranteeType || 'year') : undefined,
      'stk:guarantee': data.guarantee > 0 ? Number(data.guarantee) : undefined,
      'stk:description': data.description,
      'stk:description2': data.description2,
      'stk:note': data.note,
    };

    return this.send('stk:stock', '2.0', { 'stk:stockHeader': header }, 'Create stock');
  }

  async createOrder(header: any, items: any[]): Promise<PohodaResponse> {
    const type = header.type === 'issuedOrder' ? 'issuedOrder' : 'receivedOrder';
    const orderItems = items.map(item => ({
      'ord:text': item.text || '',
      'ord:quantity': Number(item.quantity || 1),
      'ord:unit': item.unit,
      'ord:rateVAT': item.vatRate || 'high',
      'ord:homeCurrency': { 'typ:unitPrice': Number(item.unitPrice || 0) },
    }));

    const data = {
      'ord:orderHeader': {
        'ord:orderType': type,
        'ord:date': header.date,
        'ord:partnerIdentity': this.buildPartnerIdentity(header),
      },
      'ord:orderDetail': {
        'ord:orderItem': orderItems
      },
    };

    return this.send('ord:order', '2.0', data, 'Create order');
  }

  async printRecord(options: any): Promise<PohodaResponse> {
    const { agenda, recordId, reportId, pdfPath = '', pdfBase64 = false, printer = '', copies = 1, emailTo = '', emailSubject = '', emailBody = '' } = options;

    if ((pdfBase64 || emailTo !== '') && pdfPath === '') {
      throw new Error('pdfPath is required when using pdfBase64 or emailTo');
    }

    const printerSettings: any = {
      'prn:report': { 'prn:id': Number(reportId) },
    };
    if (printer) {
      printerSettings['prn:printer'] = printer;
    }
    if (pdfPath) {
      const pdf: any = { 'prn:fileName': pdfPath };
      if (pdfBase64) {
        pdf['prn:binaryData'] = { 'prn:responseXml': 'true' };
      }
      if (emailTo) {
        pdf['prn:sendMail'] = {
          'prn:to': { 'prn:email': emailTo },
          'prn:subject': emailSubject,
          'prn:body': emailBody,
        };
      }
      printerSettings['prn:pdf'] = pdf;
    }
    if (copies > 1) {
      printerSettings['prn:parameters'] = { 'prn:copy': Math.min(Number(copies), 20) };
    }

    const data = {
      'prn:record': {
        '@agenda': agenda,
        'ftr:filter': { 'ftr:id': Number(recordId) },
      },
      'prn:printerSettings': printerSettings,
    };

    return this.send('prn:print', '1.0', data, `Print ${agenda}`);
  }

  async sendRawXml(innerXml: string, note: string = ''): Promise<PohodaResponse> {
    const xml = this.xmlUtils.buildRawDataPack(this.ico, this.application, innerXml, note);
    return this.postXml(xml);
  }

  private async send(rootElement: string, version: string, data: any, note: string, rootAttrs: any = {}): Promise<PohodaResponse> {
    const xml = this.xmlUtils.buildDataPack(this.ico, this.application, rootElement, version, data, note, rootAttrs);
    return this.postXml(xml);
  }

  private async postXml(xml: string): Promise<PohodaResponse> {
    try {
      const response = await axios.post(`${this.url}/xml`, xml, {
        headers: {
          'Content-Type': 'text/xml',
          'STW-Authorization': this.authHeader,
        },
        responseType: 'arraybuffer',
      });
      return this.xmlUtils.parseResponse(response.data);
    } catch (error: any) {
      if (error.response?.data) {
        try {
          // Try parsing error response if it's XML
          return this.xmlUtils.parseResponse(error.response.data);
        } catch {
          throw new Error(`mServer returned HTTP ${error.response.status}: ${error.response.data.toString()}`);
        }
      }
      throw error;
    }
  }

  private ids(value: string | undefined): any {
    return value ? { 'typ:ids': value } : undefined;
  }

  private buildPartnerIdentity(header: any): any {
    const partnerId = Number(header.partnerId || 0);
    if (partnerId > 0) {
      return { 'typ:id': partnerId };
    }

    if (!header.partnerName) return undefined;

    return {
      'typ:address': {
        '@linkToAddress': 'true',
        'typ:company': header.partnerName,
        'typ:ico': header.partnerIco,
        'typ:street': header.partnerStreet,
        'typ:city': header.partnerCity,
        'typ:zip': header.partnerZip,
      }
    };
  }

  private buildPaymentType(paymentType: string | undefined): any {
    if (!paymentType) return undefined;
    if (['draft', 'cash', 'card', 'compensation'].includes(paymentType)) {
      return { 'typ:paymentType': paymentType };
    }
    return { 'typ:ids': paymentType };
  }

  private buildFilterData(filter: any): any {
    const data: any = {};
    for (const key in filter) {
      const value = filter[key];
      if (value === '' || value === null || value === undefined) continue;

      switch (key) {
        case 'id': data['ftr:id'] = Number(value); break;
        case 'dateFrom': data['ftr:dateFrom'] = value; break;
        case 'dateTill': data['ftr:dateTill'] = value; break;
        case 'lastChanges': data['ftr:lastChanges'] = value; break;
        case 'company': data['ftr:selectedCompanys'] = { 'ftr:company': value }; break;
        case 'ico': data['ftr:selectedIco'] = { 'ftr:ico': value }; break;
        case 'number': data['ftr:selectedNumbers'] = { 'ftr:number': { 'ftr:numberRequested': value } }; break;
        case 'code': data['ftr:code'] = value; break;
        case 'name': data['ftr:name'] = value; break;
        case 'EAN': data['ftr:EAN'] = value; break;
        case 'storage': data['ftr:storage'] = { 'typ:ids': value }; break;
        case 'store': data['ftr:store'] = { 'typ:ids': value }; break;
        case 'internet': data['ftr:internet'] = Boolean(value); break;
      }
    }
    return data;
  }
}
