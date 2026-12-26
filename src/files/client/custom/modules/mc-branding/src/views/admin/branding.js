import SettingsEditRecordView from 'views/settings/record/edit';
import scene from 'mc-branding:helpers/scene';

/**
 * Administration > Branding.
 */
export default class BrandingAdminView extends SettingsEditRecordView {

    layoutName = 'branding'

    isWide = true

    setup() {
        super.setup();

        this.on('save', initialAttributes => {
            // The icon is in the metadata, and the metadata are in the cache.
            if ((this.model.get('brandingFaviconId') ?? null) !== (initialAttributes.brandingFaviconId ?? null)) {
                Espo.Ajax.postRequest('Admin/clearCache');
            }

            scene.refresh();
        });
    }
}
