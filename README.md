Pohoda MCP Server (Node.js)
===========================

MCP server pro účetní software [Pohoda](https://www.stormware.cz/pohoda/) od Stormware, přepsaný do Node.js (TypeScript).
Komunikuje s Pohodou přes [mServer XML API](https://www.stormware.cz/pohoda/xml/mserver/).

Propojte svého AI asistenta přímo s účetnictvím. Ptejte se na faktury, procházejte
adresář, kontrolujte zásoby, vytvářejte nové doklady nebo si nechte vytisknout
fakturu do PDF. Stačí napsat, co potřebujete, a MCP server se postará o komunikaci
s Pohodou.


Vlastnosti Node.js verze
-------------------------

- Kompletně v **TypeScriptu** pro lepší stabilitu a typovou bezpečnost.
- Podpora **UTF-8** pro odesílání požadavků (zjednodušuje práci s diakritikou).
- Automatické dekódování odpovědí z **Windows-1250**.
- Využívá oficiální `@modelcontextprotocol/sdk`.


Požadavky
---------

- Node.js 18+
- Pohoda s aktivním mServerem


Nastavení mServeru v Pohodě
---------------------------

Před použitím MCP serveru je potřeba v Pohodě zapnout a nakonfigurovat mServer.
Podrobný návod s obrázky najdete na stránkách [Pohoda](https://www.stormware.cz/pohoda/xml/mserver/nastaveni/).

1. V programu Pohoda: **Účetní jednotky > Databáze > POHODA mServer**.
2. Vytvořte novou instanci (Nastavte Název, Účetní jednotku a Port, např. 444).
3. Spusťte mServer.


Instalace MCP serveru
---------------------

```bash
git clone https://github.com/dg/pohoda-mcp.git
cd pohoda-mcp
npm install
npm run build
```


Konfigurace
-----------

Vytvořte soubor `.env` v kořenovém adresáři (můžete použít `.env.example` jako vzor):

```env
POHODA_URL=http://localhost:444
POHODA_ICO=12345678
POHODA_USERNAME=admin
POHODA_PASSWORD=
```

| Proměnná          | Popis                          | Výchozí                |
|--------------------|--------------------------------|------------------------|
| `POHODA_URL`       | URL mServeru                   | `http://localhost:444` |
| `POHODA_ICO`       | IČO účetní jednotky            | (povinné)              |
| `POHODA_USERNAME`  | Uživatelské jméno pro mServer  |                        |
| `POHODA_PASSWORD`  | Heslo                          |                        |


Použití v agentech (např. Claude Code)
--------------------------------------

Přidejte do `.mcp.json` nebo do project settings:

```json
{
  "mcpServers": {
    "pohoda": {
      "command": "node",
      "args": ["C:/cesta/k/pohoda-mcp/dist/index.js"],
      "env": {
        "POHODA_URL": "http://localhost:444",
        "POHODA_ICO": "12345678",
        "POHODA_USERNAME": "Admin",
        "POHODA_PASSWORD": ""
      }
    }
  }
}
```


Dostupné nástroje
-----------------

### pohoda_status
Ověří, jestli mServer běží a odpovídá.

### pohoda_list
Hlavní nástroj pro čtení dat. Vrací záznamy z libovolné agendy s možností filtrování.
Podporuje agendy: `invoice`, `addressbook`, `stock`, `order`, `voucher`, `bank`, `contract`, `intDoc` atd.
Agenda `invoice` vyžaduje parametr `invoiceType`: `issuedInvoice` nebo `receivedInvoice`.

### pohoda_create_invoice
Vytvoření vydané nebo přijaté faktury včetně položek a vazeb na sklad.

### pohoda_create_address
Vytvoření záznamu v adresáři.

### pohoda_create_stock
Vytvoření skladové karty (EAN, ceny, záruky atd.).

### pohoda_create_order
Vytvoření přijaté nebo vydané objednávky.

### pohoda_print
Tisk nebo export do PDF libovolného záznamu. Podporuje export do souboru, návrat PDF v Base64 nebo odeslání emailem.

### pohoda_raw_xml
Odeslání libovolného XML požadavku do mServeru pro pokročilé operace.


Struktura projektu
------------------

```
src/
  index.ts      vstupní bod MCP serveru, definice nástrojů
  client.ts     klient pro komunikaci s mServerem
  xml.ts        utility pro generování a parsování XML (UTF-8/Windows-1250)
dist/           zkompilovaný kód (po npm run build)
```


Licence
-------

MIT
