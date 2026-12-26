import View from 'view';
import scene from 'mc-branding:helpers/scene';

/**
 * A hidden navbar item. It starts Branding in the CRM each time the navbar is rendered.
 */
export default class BrandingNavbarItemView extends View {

    templateContent = '<span></span>'

    afterRender() {
        scene.startCrm(scene.mode === 'crm' ? scene.state : this.getHelper().getAppParam('brandingState'));
    }
}
