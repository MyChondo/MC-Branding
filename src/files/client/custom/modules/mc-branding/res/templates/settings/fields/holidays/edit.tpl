<div class="branding-items branding-items-holidays">
{{#each items}}
    <div class="branding-item" data-index="{{index}}">
        <div class="branding-item-cell">
            <label for="{{../name}}-name-{{index}}">{{translate 'brandingHolidayName' scope='Settings'}}</label>
            <input
                type="text"
                class="form-control"
                id="{{../name}}-name-{{index}}"
                data-key="name"
                value="{{name}}"
                maxlength="100"
                autocomplete="off"
            >
        </div>
        {{#each days}}
            <div class="branding-item-cell" role="group" aria-label="{{label}}">
                <label for="{{../../name}}-{{dayKey}}-{{../index}}">{{label}}</label>
                <div class="branding-item-date">
                    <select
                        class="form-control"
                        id="{{../../name}}-{{dayKey}}-{{../index}}"
                        data-key="{{dayKey}}"
                    >
                    {{#each dayOptions}}
                        <option value="{{value}}" {{#if isSelected}}selected{{/if}}>{{label}}</option>
                    {{/each}}
                    </select>
                    <select
                        class="form-control"
                        data-key="{{monthKey}}"
                        aria-label="{{label}}"
                    >
                    {{#each monthOptions}}
                        <option value="{{value}}" {{#if isSelected}}selected{{/if}}>{{label}}</option>
                    {{/each}}
                    </select>
                </div>
            </div>
        {{/each}}
        <div class="branding-item-cell">
            <label>{{translate 'brandingHolidayLogo' category='fields' scope='Settings'}}</label>
            <div class="field" data-logo="{{logoViewKey}}">{{{var logoViewKey ../this}}}</div>
        </div>
        <div class="branding-item-buttons btn-group">
            <button
                type="button"
                class="btn btn-default btn-icon"
                data-action="moveItemUp"
                title="{{translate 'brandingMoveUp' scope='Settings'}}"
                {{#if isFirst}}disabled{{/if}}
            ><span class="fas fa-arrow-up"></span></button>
            <button
                type="button"
                class="btn btn-default btn-icon"
                data-action="moveItemDown"
                title="{{translate 'brandingMoveDown' scope='Settings'}}"
                {{#if isLast}}disabled{{/if}}
            ><span class="fas fa-arrow-down"></span></button>
            <button
                type="button"
                class="btn btn-default btn-icon"
                data-action="removeItem"
                title="{{translate 'Remove'}}"
            ><span class="fas fa-times"></span></button>
        </div>
    </div>
{{/each}}
</div>
<button
    type="button"
    class="btn btn-default"
    data-action="addItem"
    {{#unless canAdd}}disabled{{/unless}}
>{{translate 'brandingAddHoliday' scope='Settings'}}</button>
