import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import iconv from 'iconv-lite';

export const NAMESPACES = {
  dat: 'http://www.stormware.cz/schema/version_2/data.xsd',
  typ: 'http://www.stormware.cz/schema/version_2/type.xsd',
  ftr: 'http://www.stormware.cz/schema/version_2/filter.xsd',
  inv: 'http://www.stormware.cz/schema/version_2/invoice.xsd',
  ord: 'http://www.stormware.cz/schema/version_2/order.xsd',
  adb: 'http://www.stormware.cz/schema/version_2/addressbook.xsd',
  stk: 'http://www.stormware.cz/schema/version_2/stock.xsd',
  prn: 'http://www.stormware.cz/schema/version_2/print.xsd',
  lst: 'http://www.stormware.cz/schema/version_2/list.xsd',
  lStk: 'http://www.stormware.cz/schema/version_2/list_stock.xsd',
  lAdb: 'http://www.stormware.cz/schema/version_2/list_addBook.xsd',
  lCon: 'http://www.stormware.cz/schema/version_2/list_contract.xsd',
  lCen: 'http://www.stormware.cz/schema/version_2/list_centre.xsd',
  lAcv: 'http://www.stormware.cz/schema/version_2/list_activity.xsd',
};

export interface PohodaResponse {
  state: string;
  programVersion: string;
  items: Array<{
    id: string;
    state: string;
    data: any;
  }>;
}

export class XmlUtils {
  private builder: XMLBuilder;
  private parser: XMLParser;

  constructor() {
    this.builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: '@',
      format: true,
      suppressEmptyNode: true,
    });

    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@',
      textNodeName: '#text',
    });
  }

  /**
   * Build a dataPack XML for Pohoda.
   */
  buildDataPack(
    ico: string,
    application: string,
    rootElement: string,
    version: string,
    data: any,
    note: string = '',
    rootAttrs: Record<string, string> = {}
  ): string {
    const id = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');

    const [prefix, name] = rootElement.split(':');

    const dataPack: any = {
      '@id': id,
      '@ico': ico,
      '@application': application,
      '@version': '2.0',
      '@note': note,
    };

    // Add namespaces
    for (const [p, uri] of Object.entries(NAMESPACES)) {
      dataPack[`@xmlns:${p}`] = uri;
    }

    const rootNode: any = {
      '@version': version,
      ...rootAttrs,
      ...this.processData(data),
    };

    dataPack['dat:dataPackItem'] = {
      '@id': id,
      '@version': '2.0',
      [rootElement]: rootNode,
    };

    const xmlObj = {
      '?xml': { '@version': '1.0', '@encoding': 'utf-8' },
      'dat:dataPack': dataPack,
    };

    return this.builder.build(xmlObj);
  }

  /**
   * Build dataPack XML from raw inner XML string.
   */
  buildRawDataPack(ico: string, application: string, innerXml: string, note: string = ''): string {
    const id = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
    // Using manual string building for raw XML to avoid escaping issues
    return `<?xml version="1.0" encoding="utf-8"?>
<dat:dataPack xmlns:dat="${NAMESPACES.dat}" xmlns:typ="${NAMESPACES.typ}" id="${id}" ico="${ico}" application="${application}" version="2.0" note="${note}">
<dat:dataPackItem id="${id}" version="2.0">
${innerXml}
</dat:dataPackItem>
</dat:dataPack>`;
  }

  /**
   * Parse Pohoda response XML.
   */
  parseResponse(buffer: Buffer): PohodaResponse {
    const xml = iconv.decode(buffer, 'win1250');
    const obj = this.parser.parse(xml);

    const dataPack = obj['rsp:responsePack'] || obj['dat:responsePack'];
    if (!dataPack) {
      throw new Error('Invalid response: responsePack not found');
    }

    const state = dataPack['@state'] || 'unknown';
    const programVersion = dataPack['@programVersion'] || '';

    let items = dataPack['rsp:responsePackItem'] || dataPack['dat:responsePackItem'] || [];
    if (!Array.isArray(items)) {
      items = [items];
    }

    const parsedItems = items.map((item: any) => {
      const id = item['@id'] || '';
      const itemState = item['@state'] || 'unknown';
      
      // Find the first child that isn't an attribute
      let data = {};
      for (const key in item) {
        if (!key.startsWith('@')) {
          data = this.simplifyData(item[key]);
          break;
        }
      }

      return { id, state: itemState, data };
    });

    return { state, programVersion, items: parsedItems };
  }

  /**
   * Recursively process data to handle specific types (dates, booleans).
   */
  private processData(data: any): any {
    if (data === null || data === undefined) return undefined;
    if (typeof data !== 'object') return data;
    if (data instanceof Date) return data.toISOString().split('T')[0];

    if (Array.isArray(data)) {
      return data.map(v => this.processData(v));
    }

    const result: any = {};
    for (const key in data) {
      const val = data[key];
      if (val === null || val === undefined || val === '') continue;

      if (key.startsWith('@')) {
        result[key] = val;
      } else {
        result[key] = this.processData(val);
      }
    }
    return result;
  }

  /**
   * Simplify parsed XML data to more readable JS object.
   */
  private simplifyData(data: any): any {
    if (typeof data !== 'object' || data === null) return data;

    if (data['#text'] !== undefined && Object.keys(data).length === 1) {
      return data['#text'];
    }

    const result: any = {};
    for (const key in data) {
      if (key === '#text') {
        result.value = data[key];
      } else {
        result[key] = this.simplifyData(data[key]);
      }
    }
    return result;
  }
}
