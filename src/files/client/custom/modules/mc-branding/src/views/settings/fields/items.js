import BaseFieldView from 'views/fields/base';

/**
 * A list of items that are edited in place: add, move, remove. Base for the links and the holidays.
 *
 * In the template an item is an element with `data-index`, its inputs have `data-key`.
 *
 * @abstract
 */
export default class ItemsFieldView extends BaseFieldView {

    type = 'jsonArray'

    validations = ['items']

    /** @protected */
    maxCount = 20

    /** @type {Object[]} */
    items

    data() {
        return {
            ...super.data(),
            items: this.items.map((item, i) => ({
                ...this.getItemData(item),
                index: i,
                isFirst: i === 0,
                isLast: i === this.items.length - 1,
            })),
            canAdd: this.items.length < this.maxCount,
        };
    }

    setup() {
        super.setup();

        this.loadItems();

        this.listenTo(this.model, `change:${this.name}`, (model, value, options) => {
            if (options.fromField !== this.name) {
                this.loadItems();
            }
        });

        this.addActionHandler('addItem', () => this.addItem());
        this.addActionHandler('moveItemUp', (e, target) => this.moveItem(target, -1));
        this.addActionHandler('moveItemDown', (e, target) => this.moveItem(target, 1));
        this.addActionHandler('removeItem', (e, target) => this.removeItem(target));

        this.addHandler('input', '[data-key]', (e, target) => this.changeItem(target));
        this.addHandler('change', '[data-key]', (e, target) => this.changeItem(target));
    }

    /**
     * @protected
     */
    loadItems() {
        const list = this.model.get(this.name);
        const defaults = Object.entries(this.createItem());

        // The config file can be edited by hand. The page must open with wrong values too.
        this.items = (Array.isArray(list) ? list : []).map(item => Object.fromEntries(
            defaults.map(([key, value]) => [key, typeof item?.[key] === 'string' ? item[key] : value])
        ));
    }

    /**
     * A new item. It has all keys; a value is a string or null.
     *
     * @abstract
     * @protected
     * @return {Object}
     */
    createItem() {
        return {};
    }

    /**
     * @protected
     * @param {Object} item
     * @return {Object}
     */
    getItemData(item) {
        return item;
    }

    /**
     * A value for the model.
     *
     * @protected
     * @param {Object} item
     * @return {Object}
     */
    fetchItem(item) {
        return item;
    }

    /**
     * @protected
     * @param {Object} item
     * @return {[string, string]|null} An input key and a message, or null if valid.
     */
    findItemError(item) { // eslint-disable-line no-unused-vars
        return null;
    }

    fetch() {
        return {[this.name]: this.items.map(item => this.fetchItem(item))};
    }

    // noinspection JSUnusedGlobalSymbols
    validateItems() {
        let isInvalid = false;

        this.items.forEach((item, i) => {
            const error = this.findItemError(item);

            if (!error) {
                return;
            }

            const [key, message] = error;

            this.showValidationMessage(message, `[data-index="${i}"] [data-key="${key}"]`);

            isInvalid = true;
        });

        return isInvalid;
    }

    /**
     * @protected
     */
    changeItem(target) {
        const item = this.items[this.getIndex(target)];

        item[target.dataset.key] = target.value;

        this.trigger('change');
    }

    /**
     * @private
     */
    async addItem() {
        this.items.push(this.createItem());

        await this.updateItems();

        this.focusItem(this.items.length - 1, '[data-key]');
    }

    /**
     * @private
     */
    async moveItem(target, shift) {
        const index = this.getIndex(target);
        const newIndex = index + shift;

        if (!this.items[newIndex]) {
            return;
        }

        [this.items[index], this.items[newIndex]] = [this.items[newIndex], this.items[index]];

        await this.updateItems();

        this.focusItem(newIndex, `[data-action="${target.dataset.action}"]:enabled, button:enabled`);
    }

    /**
     * @private
     */
    async removeItem(target) {
        this.items.splice(this.getIndex(target), 1);

        await this.updateItems();

        this.element.querySelector('[data-action="addItem"]')?.focus();
    }

    /**
     * @protected
     */
    async updateItems() {
        this.trigger('change');

        await this.reRender();
    }

    /**
     * @private
     */
    focusItem(index, selector) {
        this.element.querySelector(`[data-index="${index}"]`)?.querySelector(selector)?.focus();
    }

    /**
     * @protected
     * @param {HTMLElement} target
     * @return {number}
     */
    getIndex(target) {
        return Number(target.closest('[data-index]').dataset.index);
    }
}
