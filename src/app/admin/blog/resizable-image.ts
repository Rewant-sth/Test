import { Image } from '@tiptap/extension-image'

const MIN_WIDTH = 80

// Extends the base Image extension with a `width` attribute and a drag
// handle so admins can resize images directly in the editor. Width is
// serialized as a plain HTML `width` attribute (not inline style) so it
// stays inside the DOMPurify allowlist in src/lib/sanitize.ts.
export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => {
          const width = element.getAttribute('width')
          return width ? Number(width) : null
        },
        renderHTML: (attributes) => {
          if (!attributes.width) return {}
          return { width: attributes.width }
        },
      },
    }
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const container = document.createElement('div')
      container.style.position = 'relative'
      container.style.display = 'inline-block'
      container.style.maxWidth = '100%'
      container.style.lineHeight = '0'

      const img = document.createElement('img')
      const applyAttrs = () => {
        img.src = node.attrs.src
        img.alt = node.attrs.alt ?? ''
        if (node.attrs.title) img.title = node.attrs.title
        img.style.width = node.attrs.width ? `${node.attrs.width}px` : '100%'
      }
      applyAttrs()
      img.style.display = 'block'
      img.style.maxWidth = '100%'
      img.style.height = 'auto'
      img.style.borderRadius = '0.75rem'

      const handle = document.createElement('div')
      handle.contentEditable = 'false'
      handle.style.position = 'absolute'
      handle.style.right = '4px'
      handle.style.bottom = '4px'
      handle.style.width = '12px'
      handle.style.height = '12px'
      handle.style.borderRadius = '9999px'
      handle.style.background = 'white'
      handle.style.border = '2px solid #3b82f6'
      handle.style.cursor = 'nwse-resize'
      handle.style.opacity = '0'
      handle.style.transition = 'opacity 0.15s'

      container.addEventListener('mouseenter', () => {
        if (editor.isEditable) handle.style.opacity = '1'
      })
      container.addEventListener('mouseleave', () => {
        handle.style.opacity = '0'
      })

      handle.addEventListener('mousedown', (event) => {
        event.preventDefault()
        const startX = event.clientX
        const startWidth = img.getBoundingClientRect().width

        function onMouseMove(moveEvent: MouseEvent) {
          const nextWidth = Math.max(MIN_WIDTH, Math.round(startWidth + (moveEvent.clientX - startX)))
          img.style.width = `${nextWidth}px`
        }

        function onMouseUp() {
          document.removeEventListener('mousemove', onMouseMove)
          document.removeEventListener('mouseup', onMouseUp)
          const finalWidth = Math.round(img.getBoundingClientRect().width)
          const pos = typeof getPos === 'function' ? getPos() : undefined
          if (typeof pos === 'number') {
            editor.chain().setNodeSelection(pos).updateAttributes('image', { width: finalWidth }).run()
          }
        }

        document.addEventListener('mousemove', onMouseMove)
        document.addEventListener('mouseup', onMouseUp)
      })

      container.append(img, handle)

      return {
        dom: container,
        update: (updatedNode) => {
          if (updatedNode.type.name !== 'image') return false
          node = updatedNode
          applyAttrs()
          return true
        },
      }
    }
  },
})
