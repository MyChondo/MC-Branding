<div class="branding-items branding-items-links">
{{#each items}}
    <div class="branding-item" data-index="{{index}}">
        <div class="branding-item-cell">
            <label for="{{../name}}-text-{{index}}">{{translate 'brandingLinkText' scope='Settings'}}</label>
            <input
                type="text"
                class="form-control"
                id="{{../name}}-text-{{index}}"
                data-key="text"
                value="{{text}}"
                maxlength="200"
                autocomplete="off"
            >
        </div>
        <div class="branding-item-cell">
            <label for="{{../name}}-url-{{index}}">{{translate 'brandingLinkUrl' scope='Settings'}}</label>
            <input
                type="text"
                class="form-control"
                id="{{../name}}-url-{{index}}"
                data-key="url"
                value="{{url}}"
                maxlength="2000"
                placeholder="https:// / mailto:"
                autocomplete="off"
                spellcheck="false"
            >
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
>{{translate 'brandingAddLink' scope='Settings'}}</button>
