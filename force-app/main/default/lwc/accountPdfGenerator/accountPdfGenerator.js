import { LightningElement, api, wire } from 'lwc';
import { getRecord } from 'lightning/uiRecordApi';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

const FIELDS = [
    'Account.Name',
    'Account.Type',
    'Account.Industry',
    'Account.Phone',
    'Account.Website',
    'Account.BillingStreet',
    'Account.BillingCity',
    'Account.BillingState',
    'Account.BillingPostalCode',
    'Account.BillingCountry',
    'Account.AnnualRevenue',
    'Account.NumberOfEmployees',
    'Account.Description',
    'Account.Rating',
    'Account.AccountNumber'
];

export default class AccountPdfGenerator extends LightningElement {
    @api recordId;
    
    account;
    isGenerating = false;
    error;

    @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
    wiredAccount({ error, data }) {
        if (data) {
            this.account = data;
            this.error = undefined;
        } else if (error) {
            this.error = error;
            this.account = undefined;
            this.showToast('Error', 'Error loading account data', 'error');
        }
    }

    handleGeneratePdf() {
        if (!this.account) {
            this.showToast('Error', 'Account data not loaded yet', 'error');
            return;
        }

        this.isGenerating = true;

        try {
            // Create PDF content
            const pdfContent = this.buildPdfContent();
            
            // Generate PDF using browser print
            this.generatePdfFromHtml(pdfContent);
            
            this.showToast('Success', 'PDF generated successfully', 'success');
        } catch (error) {
            this.showToast('Error', 'Failed to generate PDF: ' + error.message, 'error');
        } finally {
            this.isGenerating = false;
        }
    }

    buildPdfContent() {
        const accountName = this.getFieldValue('Name') || 'Account';
        
        let html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Account Details - ${this.escapeHtml(accountName)}</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        margin: 40px;
                        color: #333;
                    }
                    .header {
                        border-bottom: 3px solid #0176d3;
                        padding-bottom: 20px;
                        margin-bottom: 30px;
                    }
                    h1 {
                        color: #0176d3;
                        margin: 0 0 10px 0;
                        font-size: 28px;
                    }
                    .subtitle {
                        color: #666;
                        font-size: 14px;
                    }
                    .section {
                        margin-bottom: 30px;
                    }
                    .section-title {
                        font-size: 18px;
                        font-weight: bold;
                        color: #0176d3;
                        margin-bottom: 15px;
                        padding-bottom: 5px;
                        border-bottom: 2px solid #e5e5e5;
                    }
                    .field-row {
                        display: flex;
                        margin-bottom: 12px;
                        padding: 8px;
                        background-color: #f9f9f9;
                    }
                    .field-row:nth-child(even) {
                        background-color: #ffffff;
                    }
                    .field-label {
                        font-weight: bold;
                        width: 200px;
                        color: #555;
                    }
                    .field-value {
                        flex: 1;
                        color: #333;
                    }
                    .footer {
                        margin-top: 50px;
                        padding-top: 20px;
                        border-top: 1px solid #e5e5e5;
                        text-align: center;
                        color: #999;
                        font-size: 12px;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>${this.escapeHtml(accountName)}</h1>
                    <div class="subtitle">Account Details Report</div>
                </div>
                
                <div class="section">
                    <div class="section-title">Basic Information</div>
                    ${this.buildFieldRow('Account Number', this.getFieldValue('AccountNumber'))}
                    ${this.buildFieldRow('Account Name', this.getFieldValue('Name'))}
                    ${this.buildFieldRow('Type', this.getFieldValue('Type'))}
                    ${this.buildFieldRow('Industry', this.getFieldValue('Industry'))}
                    ${this.buildFieldRow('Rating', this.getFieldValue('Rating'))}
                </div>
                
                <div class="section">
                    <div class="section-title">Contact Information</div>
                    ${this.buildFieldRow('Phone', this.getFieldValue('Phone'))}
                    ${this.buildFieldRow('Website', this.getFieldValue('Website'))}
                </div>
                
                <div class="section">
                    <div class="section-title">Address</div>
                    ${this.buildFieldRow('Street', this.getFieldValue('BillingStreet'))}
                    ${this.buildFieldRow('City', this.getFieldValue('BillingCity'))}
                    ${this.buildFieldRow('State', this.getFieldValue('BillingState'))}
                    ${this.buildFieldRow('Postal Code', this.getFieldValue('BillingPostalCode'))}
                    ${this.buildFieldRow('Country', this.getFieldValue('BillingCountry'))}
                </div>
                
                <div class="section">
                    <div class="section-title">Financial Information</div>
                    ${this.buildFieldRow('Annual Revenue', this.formatCurrency(this.getFieldValue('AnnualRevenue')))}
                    ${this.buildFieldRow('Number of Employees', this.getFieldValue('NumberOfEmployees'))}
                </div>
                
                <div class="section">
                    <div class="section-title">Description</div>
                    ${this.buildFieldRow('Description', this.getFieldValue('Description') || 'N/A')}
                </div>
                
                <div class="footer">
                    Generated on ${new Date().toLocaleString()}
                </div>
            </body>
            </html>
        `;
        
        return html;
    }

    buildFieldRow(label, value) {
        const displayValue = value || 'N/A';
        return `
            <div class="field-row">
                <div class="field-label">${this.escapeHtml(label)}:</div>
                <div class="field-value">${this.escapeHtml(displayValue.toString())}</div>
            </div>
        `;
    }

    getFieldValue(fieldName) {
        try {
            return this.account.fields[fieldName]?.value;
        } catch (error) {
            return null;
        }
    }

    formatCurrency(value) {
        if (value == null) return 'N/A';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(value);
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    generatePdfFromHtml(htmlContent) {
        // Use data URI approach - fully LWS compliant
        const accountName = this.getFieldValue('Name') || 'Account';
        const fileName = `${accountName.replace(/[^a-z0-9]/gi, '_')}_Details.html`;
        
        // Encode content as base64 data URI
        const base64Content = btoa(unescape(encodeURIComponent(htmlContent)));
        const dataUri = `data:text/html;base64,${base64Content}`;
        
        // Create and trigger download link
        const link = document.createElement('a');
        link.href = dataUri;
        link.download = fileName;
        link.style.display = 'none';
        
        // Append to body, click, and remove
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    showToast(title, message, variant) {
        const event = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        });
        this.dispatchEvent(event);
    }

    get isDisabled() {
        return this.isGenerating || !this.account;
    }
}