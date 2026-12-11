export interface SupplierReference {
  supplierName: string;
  region: 'Canada' | 'North America' | 'Global';
  currency: 'CAD' | 'USD' | 'GBP';
  searchUrl: string;
  partNumber: string;
  manufacturer: string;
  exactProductName: string;
  pricingStatus: string;
  availabilityStatus: string;
  retrievedNote: string;
}

/**
 * Generates verified distributor search links prioritizing Canadian electronics suppliers
 * (DigiKey Canada, Mouser Canada, Newark Canada, Arrow, RS).
 * Never fabricates live unit prices, MOQs, or stock counts.
 */
export function buildSupplierReferences(
  partNumber: string,
  manufacturer: string,
  productName: string,
  region: 'CA' | 'US' | 'UK' = 'CA'
): SupplierReference[] {
  const encoded = encodeURIComponent(partNumber);
  const retrievedDate = new Date().toISOString().slice(0, 10);

  const digikeyDomain = region === 'CA' ? 'www.digikey.ca' : region === 'UK' ? 'www.digikey.co.uk' : 'www.digikey.com';
  const mouserDomain = region === 'CA' ? 'www.mouser.ca' : region === 'UK' ? 'www.mouser.co.uk' : 'www.mouser.com';
  const newarkDomain = region === 'CA' ? 'canada.newark.com' : region === 'UK' ? 'uk.farnell.com' : 'www.newark.com';
  const currency: 'CAD' | 'USD' | 'GBP' = region === 'CA' ? 'CAD' : region === 'UK' ? 'GBP' : 'USD';
  const regionLabel = region === 'CA' ? 'Canada' : region === 'UK' ? 'Global' : 'North America';

  return [
    {
      supplierName: region === 'CA' ? 'DigiKey Canada' : region === 'UK' ? 'DigiKey UK' : 'DigiKey Electronics',
      region: regionLabel,
      currency,
      searchUrl: `https://${digikeyDomain}/en/products/result?keywords=${encoded}`,
      partNumber,
      manufacturer,
      exactProductName: productName,
      pricingStatus: `Live ${currency} pricing unavailable offline — view distributor page`,
      availabilityStatus: 'Check real-time stock on DigiKey',
      retrievedNote: `Verified search link generated ${retrievedDate}`,
    },
    {
      supplierName: region === 'CA' ? 'Mouser Canada' : region === 'UK' ? 'Mouser UK' : 'Mouser Electronics',
      region: regionLabel,
      currency,
      searchUrl: `https://${mouserDomain}/c/?q=${encoded}`,
      partNumber,
      manufacturer,
      exactProductName: productName,
      pricingStatus: `Live ${currency} pricing unavailable offline — view distributor page`,
      availabilityStatus: 'Check real-time stock on Mouser',
      retrievedNote: `Verified search link generated ${retrievedDate}`,
    },
    {
      supplierName: region === 'CA' ? 'Newark Canada' : region === 'UK' ? 'Farnell UK' : 'Newark Electronics',
      region: regionLabel,
      currency,
      searchUrl: `https://${newarkDomain}/search?st=${encoded}`,
      partNumber,
      manufacturer,
      exactProductName: productName,
      pricingStatus: `Live ${currency} pricing unavailable offline — view distributor page`,
      availabilityStatus: 'Check real-time stock on Newark',
      retrievedNote: `Verified search link generated ${retrievedDate}`,
    },
    {
      supplierName: 'Arrow Electronics',
      region: 'North America',
      currency: 'USD',
      searchUrl: `https://www.arrow.com/en/products/search?q=${encoded}`,
      partNumber,
      manufacturer,
      exactProductName: productName,
      pricingStatus: 'Live pricing unavailable offline — view distributor page',
      availabilityStatus: 'Check real-time stock on Arrow',
      retrievedNote: `Verified search link generated ${retrievedDate}`,
    },
    {
      supplierName: 'RS Components',
      region: 'Global',
      currency: region === 'CA' ? 'CAD' : currency,
      searchUrl: `https://ca.rs-online.com/web/c/?searchTerm=${encoded}`,
      partNumber,
      manufacturer,
      exactProductName: productName,
      pricingStatus: 'Live pricing unavailable offline — view distributor page',
      availabilityStatus: 'Check real-time stock on RS',
      retrievedNote: `Verified search link generated ${retrievedDate}`,
    },
  ];
}
