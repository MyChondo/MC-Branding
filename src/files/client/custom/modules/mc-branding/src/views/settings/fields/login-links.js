import ItemsFieldView from 'mc-branding:views/settings/fields/items';
import isAllowedUrl from 'mc-branding:helpers/link-url';

/**
 * Items of the login page: a text and an optional address.
 */
export default class LoginLinksFieldView extends ItemsFieldView {

    editTemplate = 'mc-branding:settings/fields/login-links/edit'

    createItem() {
        return {text: '', url: null};
    }

    fetchItem(item) {
        return {
            text: item.text.trim(),
            url: item.url?.trim() || null,
        };
    }

    findItemError(item) {
        const {text, url} = this.fetchItem(item);

        if (!text) {
            return ['text', this.translate('brandingTextRequired', 'messages', 'Settings')];
        }

        if (url && !isAllowedUrl(url)) {
            return ['url', this.translate('brandingUrlInvalid', 'messages', 'Settings')];
        }

        return null;
    }
}
