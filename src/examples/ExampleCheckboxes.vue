<script setup lang='ts'>
import { computed, ref } from 'vue'
import Checkbox from '../components/Checkbox/Checkbox.vue'
import Grid from '../components/Grid/Grid.vue'
import Radio from '../components/Radio/Radio.vue'
import RadioGroup from '../components/Radio/RadioGroup.vue'
import Switch from '../components/Switch/Switch.vue'

const fruits = ['Apple', 'Banana', 'Cherry']
const selectedFruits = ref<string[]>(['Banana'])
const allFruits = computed(() => selectedFruits.value.length === fruits.length)
const someFruits = computed(() => selectedFruits.value.length > 0 && !allFruits.value)
const terms = ref(false)

function toggleAllFruits() {
  selectedFruits.value = allFruits.value ? [] : [...fruits]
}
</script>

<template>
  <div class="mb-xxl">
    <Grid :columns="2" gap="xl">
      <div>
        <h3 class="mb-l">
          Checkbox
        </h3>
        <table class="mb-xl w-100">
          <tbody>
            <tr>
              <th>Base</th>
              <td>
                <Checkbox label="Just click me" />
              </td>
            </tr>
            <tr>
              <th>Accent</th>
              <td>
                <Checkbox label="Just click me" accent />
              </td>
            </tr>
            <tr>
              <th>Disabled</th>
              <td>
                <Checkbox disabled label="Just click me" />
              </td>
            </tr>
            <tr>
              <th>Custom icons</th>
              <td>
                <Checkbox icon-on="ph:check-fat" icon-off="ph:x-bold" label="Just click me" />
              </td>
            </tr>
            <tr>
              <th>Checked, disabled</th>
              <td>
                <Checkbox :model-value="true" disabled label="Locked on" />
              </td>
            </tr>
            <tr>
              <th>Select all <br> Indeterminate</th>
              <td>
                <Checkbox
                  :model-value="allFruits"
                  :indeterminate="someFruits"
                  label="All fruits"
                  @update:model-value="toggleAllFruits"
                />
                <div class="pl-l mt-xs">
                  <Checkbox v-for="fruit in fruits" :key="fruit" v-model="selectedFruits" :value="fruit" :label="fruit" class="mb-xxs" />
                </div>
              </td>
            </tr>
            <tr>
              <th>Array model</th>
              <td>
                <span>{{ selectedFruits.join(', ') || '-' }}</span>
              </td>
            </tr>
            <tr>
              <th>Hint, required, errors</th>
              <td>
                <Checkbox
                  v-model="terms"
                  required
                  label="I accept the terms"
                  hint="You can read them at any time"
                  :errors="terms ? [] : ['You must accept the terms']"
                />
              </td>
            </tr>
            <tr>
              <th>Custom content</th>
              <td>
                <Checkbox v-model="terms">
                  I agree to the&nbsp;<a href="#"> privacy policy</a>
                </Checkbox>
              </td>
            </tr>
          </tbody>
        </table>

        <h3 class="mb-l">
          Switch
        </h3>
        <table class="mb-xl w-100">
          <tbody>
            <tr>
              <th>Base</th>
              <td>
                <Switch class="mb-m" label="Just click me" />
                <Switch class="mb-m" hint="Get the hint bro">
                  <p>This is a long switch label inside a component bro check it out</p>
                </Switch>
                <Switch reversed label="I am reversed" hint="And this is a hint bro" />
              </td>
            </tr>
            <tr>
              <th>Accent</th>
              <td>
                <Switch label="Just click me" accent />
              </td>
            </tr>
            <tr>
              <th>Disabled</th>
              <td>
                <Switch label="Just click me" disabled />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div>
        <h3 class="mb-l">
          Radio group
        </h3>

        <table class="w-100">
          <tbody>
            <tr>
              <th>Base</th>
              <td>
                <RadioGroup>
                  <Radio value="one" label="First" />
                  <Radio value="two" label="Second" />
                  <Radio value="three" label="Third" disabled />
                </RadioGroup>
              </td>
            </tr>
            <tr>
              <th>Accent</th>
              <td>
                <RadioGroup>
                  <Radio value="one" label="First" accent />
                  <Radio value="two" label="Second" accent />
                  <Radio value="three" label="Third" disabled accent />
                </RadioGroup>
              </td>
            </tr>
            <tr>
              <th>Vertical</th>
              <td>
                <RadioGroup column>
                  <Radio value="one" label="First" />
                  <Radio value="two" label="Second" />
                  <Radio value="three" label="Third" disabled />
                </RadioGroup>
              </td>
            </tr>
            <tr>
              <th>Disabled</th>
              <td>
                <RadioGroup column disabled>
                  <Radio value="one" label="First" />
                  <Radio value="two" label="Second" />
                  <Radio value="three" label="Third" disabled />
                </RadioGroup>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Grid>
  </div>
</template>
