import ItemsFieldView from 'mc-branding:views/settings/fields/items';
import Model from 'model';

/** The field of the pictures. The server takes only pictures uploaded through it. */
const LOGO_FIELD = 'brandingHolidayLogo';

/**
 * Holidays: a name, two dates without a year ("MM-DD") and a logo.
 */
export default class HolidaysFieldView extends ItemsFieldView {

    editTemplate = 'mc-branding:settings/fields/holidays/edit'

    maxCount = 50

    setup() {
        super.setup();

        this.wait(this.createLogoViews());
    }

    createItem() {
        return {name: '', start: '01-01', end: '01-01', logoId: null, logoName: null};
    }

    getItemData(item) {
        return {
            name: item.name,
            logoViewKey: item.viewKey,
            days: ['start', 'end'].map(key => {
                const [month, day] = item[key].split('-').map(Number);

                return {
                    label: this.translate(key === 'start' ? 'brandingHolidayStart' : 'brandingHolidayEnd', 'labels', 'Settings'),
                    dayKey: `${key}Day`,
                    monthKey: `${key}Month`,
                    dayOptions: createOptions(getMonthLength(month), day),
                    monthOptions: createOptions(12, month, this.getLanguage().get('Global', 'lists', 'monthNames')),
                };
            }),
        };
    }

    fetchItem({name, start, end, logoId, logoName}) {
        return {name: name.trim(), start, end, logoId, logoName};
    }

    findItemError(item) {
        if (!item.name.trim()) {
            return ['name', this.translate('brandingNameRequired', 'messages', 'Settings')];
        }

        return null;
    }

    validateItems() {
        const isInvalid = super.validateItems();
        // A picture that is still uploading.
        const isLogoInvalid = this.items.filter(item => this.getView(item.viewKey)?.validate()).length > 0;

        return isInvalid || isLogoInvalid;
    }

    changeItem(target) {
        const match = /^(start|end)(Day|Month)$/.exec(target.dataset.key);

        if (!match) {
            super.changeItem(target);

            return;
        }

        const item = this.items[this.getIndex(target)];
        const row = target.closest('[data-index]');
        const key = match[1];

        const month = Number(row.querySelector(`[data-key="${key}Month"]`).value);
        const daySelect = row.querySelector(`[data-key="${key}Day"]`);
        const length = getMonthLength(month);
        const day = Math.min(Number(daySelect.value) || 1, length);

        // Another month can have fewer days.
        if (daySelect.options.length !== length) {
            daySelect.replaceChildren(
                ...createOptions(length, day).map(({value, label}) => new Option(label, value))
            );
        }

        daySelect.value = String(day);
        item[key] = [month, day].map(number => String(number).padStart(2, '0')).join('-');

        this.trigger('change');
    }

    async updateItems() {
        await this.createLogoViews();
        await super.updateItems();
    }

    /**
     * An image field for each holiday, with its own model.
     *
     * @private
     * @return {Promise<void>}
     */
    async createLogoViews() {
        for (const key of Object.keys(this.nestedViews ?? {})) {
            if (key.startsWith('logo-') && !this.items.some(item => item.viewKey === key)) {
                this.clearView(key);
            }
        }

        await Promise.all(this.items.filter(item => !item.viewKey).map(item => this.createLogoView(item)));
    }

    /**
     * @private
     */
    async createLogoView(item) {
        const model = new Model({
            [`${LOGO_FIELD}Id`]: item.logoId ?? null,
            [`${LOGO_FIELD}Name`]: item.logoName ?? null,
        }, {
            entityType: 'Settings',
            defs: {fields: {[LOGO_FIELD]: this.getMetadata().get(`entityDefs.Settings.fields.${LOGO_FIELD}`)}},
        });

        // Not a new record: the field view must not delete a picture before the settings are saved.
        model.id = 'settings';

        item.viewKey = `logo-${model.cid}`;

        this.listenTo(model, 'change', () => {
            item.logoId = model.get(`${LOGO_FIELD}Id`) ?? null;
            item.logoName = model.get(`${LOGO_FIELD}Name`) ?? null;

            this.trigger('change');
        });

        await this.createView(item.viewKey, 'views/fields/image', {
            selector: `[data-logo="${item.viewKey}"]`,
            model: model,
            name: LOGO_FIELD,
            mode: this.MODE_EDIT,
        });
    }
}

/**
 * @param {number} month
 * @return {number} 29 for February.
 */
function getMonthLength(month) {
    return new Date(2024, month, 0).getDate();
}

/**
 * @param {number} count
 * @param {number} selected
 * @param {string[]} [labels]
 * @return {{value: number, label: string, isSelected: boolean}[]}
 */
function createOptions(count, selected, labels) {
    return Array.from({length: count}, (_, i) => ({
        value: i + 1,
        label: labels?.[i] ?? String(i + 1),
        isSelected: i + 1 === selected,
    }));
}
