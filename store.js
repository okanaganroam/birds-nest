'use strict'
const el = id => document.getElementById(id)
const all = selector => Array.from(document.querySelectorAll(selector))

// The numbered controls on the garment and the descriptions share one state.
const pins = all('.pin')
const features = all('.explain')
function selectFeature(index) {
  for (const group of [pins, features]) {
    group.forEach((button, i) => button.setAttribute('aria-pressed', i === index))
  }
}
for (const group of [pins, features]) {
  group.forEach((button, i) => button.onclick = () => selectFeature(i))
}

const products = [
  {name:'The Swallow', file:'swallow-product.png', color:'Forest green with cream swallows'},
  {name:'The Kingfisher', file:'kingfisher.png', color:'Midnight navy with blue kingfishers'},
  {name:'The Raven', file:'raven.png', color:'Solid black with a side fly'}
]
const price = 34
const sizes = ['S','M','L','XL','XXL']
let styleIndex = 0
let selectedSize = null
const bag = new Map()
const cartDialog = el('cart')
const charity = () => document.querySelector('#choices :checked')?.value
const pairCount = () => Array.from(bag.values()).reduce((n, line) => n + line.quantity, 0)
const totalText = () => '$' + pairCount() * price + ' CAD'

function chooseStyle(i) {
  styleIndex = i
  const product = products[i]
  el('model').src = product.file
  el('model').alt = product.name + ' — ' + product.color
  el('productName').textContent = product.name
  el('fabric').textContent = product.color + '. A close, 6-inch cut in soft stretch viscose with The Nest inside.'
  all('.style').forEach((b, j) => b.setAttribute('aria-pressed', i === j))
}
products.forEach((product, i) => {
  const b = document.createElement('button')
  b.className = 'style'
  b.title = product.name + ' — ' + product.color
  b.setAttribute('aria-label', b.title)
  b.innerHTML = '<img src="' + product.file + '" alt="">'
  b.onclick = () => chooseStyle(i)
  document.querySelector('.styles').append(b)
})
chooseStyle(Math.max(0, products.findIndex(p => p.file === new URLSearchParams(location.search).get("style") + ".png")))
for (const size of sizes) {
  const b = document.createElement('button')
  b.textContent = size
  b.setAttribute('aria-pressed', false)
  b.onclick = () => {
    selectedSize = size
    el('msg').textContent = ''
    all('#sizes button').forEach(option => option.setAttribute('aria-pressed', option === b))
  }
  el('sizes').append(b)
}

function panel(id, stage, title) {
  for (const name of ['empty','pick','summary','done']) el(name).hidden = name !== id
  el('stage').textContent = stage
  el('head').textContent = title
  if (!cartDialog.open) cartDialog.showModal()
  cartDialog.scrollTop = 0
  el('head').focus({preventScroll:true})
}
function clearChoice() {
  all('#choices input').forEach(input => input.checked = false)
  el('review').disabled = true
}
function drawLines(target, editable) {
  target.replaceChildren()
  for (const [key, line] of bag) {
    const item = document.createElement('div')
    item.className = 'item'
    item.innerHTML = '<img src="' + line.product.file + '" alt=""><div><b>' +
      line.product.name + '</b><small>Size ' + line.size + ' · $' + price + ' each</small></div>'
    if (editable) {
      const qty = document.createElement('div')
      qty.className = 'qty'
      qty.innerHTML = '<button>−</button><span>' + line.quantity + '</span><button>+</button>'
      qty.querySelectorAll('button').forEach((button, index) => {
        button.setAttribute('aria-label', (index ? 'Add one ' : 'Remove one ') + line.product.name + ', size ' + line.size)
        button.onclick = () => {
          line.quantity += index ? 1 : -1
          if (line.quantity === 0) {
            bag.delete(key)
            showBag()
          } else {
            qty.querySelector('span').textContent = line.quantity
            refreshTotal()
          }
        }
      })
      item.append(qty)
    } else {
      const amount = document.createElement('strong')
      amount.textContent = line.quantity + ' × $' + price + ' = $' + price * line.quantity
      item.append(amount)
    }
    target.append(item)
  }
}
function refreshTotal() {
  el('count').textContent = pairCount()
  el('total').textContent = totalText()
}
function showBag() {
  refreshTotal()
  if (!bag.size) {
    clearChoice()
    return panel('empty','Step 1 of 3','Your bag')
  }
  drawLines(el('items'), true)
  el('review').disabled = !charity()
  panel('pick','Step 2 of 3','Choose your charity')
}
el('bag').onclick = el('edit').onclick = showBag
el('add').onclick = () => {
  if (!selectedSize) {
    el('msg').textContent = 'Choose a size first.'
    el('sizes').firstElementChild.focus()
    return
  }
  const key = styleIndex + '-' + selectedSize
  if (!bag.has(key)) bag.set(key, {product:products[styleIndex], size:selectedSize, quantity:0})
  bag.get(key).quantity++
  showBag()
}
all('.more').forEach(button => button.onclick = () => {
  cartDialog.close()
  location.hash = 'shop'
  el('shop').scrollIntoView()
})
el('choices').onchange = () => el('review').disabled = !charity()
el('review').onclick = () => {
  if (!bag.size || !charity()) return
  drawLines(el('orderLines'), false)
  el('recipient').textContent = charity()
  el('orderTotal').textContent = 'Total ' + totalText()
  panel('summary','Step 3 of 3','Place your order')
}
el('place').onclick = () => {
  if (!bag.size || !charity()) return
  el('receipt').textContent = 'You chose ' + charity() + ' for the $1 contribution from your ' + totalText() + ' demo order.'
  bag.clear()
  clearChoice()
  refreshTotal()
  panel('done','Preview complete','Thanks for picking a flock!')
}
