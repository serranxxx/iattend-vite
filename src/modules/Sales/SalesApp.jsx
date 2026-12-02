import { useState } from 'react'
import { RequireVendorSession } from './RequireVendorSession'
import { VendorPanel } from './VendorPanel'
import { VendorNewSale } from './VendorNewSale'
import { VendorPayment } from './VendorPayment'

const SalesViews = () => {
    const [view, setView] = useState({ name: 'panel' })

    if (view.name === 'nueva-venta') {
        return (
            <VendorNewSale
                onCancel={() => setView({ name: 'panel' })}
                onCreated={(venta) => setView({ name: 'cobro', venta })}
            />
        )
    }

    // Venta Por enviar: llenar cliente y evento y mandar la invitación.
    if (view.name === 'enviar') {
        return (
            <VendorNewSale
                modo="enviar"
                venta={view.venta}
                onCancel={() => setView({ name: 'panel' })}
                onSent={() => setView({ name: 'panel' })}
            />
        )
    }

    if (view.name === 'cobro') {
        return (
            <VendorPayment
                venta={view.venta}
                onDone={() => setView({ name: 'panel' })}
            />
        )
    }

    return (
        <VendorPanel
            onNewSale={() => setView({ name: 'nueva-venta' })}
            onOpenCobro={(venta) => setView({ name: 'cobro', venta })}
            onEnviar={(venta) => setView({ name: 'enviar', venta })}
        />
    )
}

export const SalesApp = () => (
    <RequireVendorSession>
        <SalesViews />
    </RequireVendorSession>
)
