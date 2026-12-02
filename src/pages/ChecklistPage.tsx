import { useEffect, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Camera, CarFront, CheckCircle2, ClipboardList, PenLine, Save } from 'lucide-react'
import {
  step1Schema,
  step2Schema,
  type PatchChecklistInput,
  type Step1FormInput,
  type Step2FormInput,
} from '../../shared/schemas'
import {
  CHECKLIST_STATUSES,
  PHOTO_CORNERS,
  type Checklist,
  type ChecklistStatus,
  type FuelLevel,
} from '../../shared/types'
import { useDataStore } from '../store/dataStore'
import { formatKm, formatPhone, formatPlate, parseNumber } from '../lib/masks'
import { fuelLabel, statusLabel } from '../lib/status'
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Loading,
  MaskedInput,
  PageTitle,
  SectionTitle,
  Select,
  Stepper,
  Textarea,
} from '../components/ui'
import { ExtraPhotos } from '../components/checklist/ExtraPhotos'
import { PhotoUpload } from '../components/checklist/PhotoUpload'
import { SignaturePad } from '../components/checklist/SignaturePad'

type Step = 1 | 2 | 3

export function ChecklistPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const clientId = searchParams.get('clientId') ?? ''
  const navigate = useNavigate()
  const { getClient, getChecklist, createChecklist, updateChecklist, saveSignature } = useDataStore()
  const [checklist, setChecklist] = useState<Checklist | null>(null)
  const [step, setStep] = useState<Step>(1)
  const [loading, setLoading] = useState(Boolean(id) || Boolean(clientId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastDraftKey = useRef<string>('')

  const form1 = useForm<Step1FormInput>({
    resolver: zodResolver(step1Schema),
    defaultValues: { clientName: '', contact: '', observation: '' },
  })
  const form2 = useForm<Step2FormInput>({
    resolver: zodResolver(step2Schema),
    defaultValues: { plate: '', brand: '', model: '', km: 0, fuelLevel: 'CHEIO' },
  })

  function snapshot() {
    const reception = form1.getValues()
    const vehicle = form2.getValues()
    return {
      recebimento: {
        clientName: reception.clientName ?? '',
        contact: reception.contact ?? '',
        observation: reception.observation ?? '',
      },
      veiculo: {
        plate: vehicle.plate ?? '',
        brand: vehicle.brand ?? '',
        model: vehicle.model ?? '',
        km: parseNumber(String(vehicle.km ?? 0)),
        fuelLevel: vehicle.fuelLevel ?? 'CHEIO',
      },
    }
  }

  function draftKey(target: Step, data: Checklist | null) {
    return JSON.stringify({
      id: data?.id ?? '',
      step: target,
      recebimento: data?.recebimento,
      veiculo: data?.veiculo,
    })
  }

  useEffect(() => {
    let active = true

    if (!id && !clientId) {
      form1.reset({ clientName: '', contact: '', observation: '' })
      form2.reset({ plate: '', brand: '', model: '', km: 0, fuelLevel: 'CHEIO' })
      setChecklist(null)
      setStep(1)
      setLoading(false)
      return
    }

    void (async () => {
      try {
        if (id) {
          const data = await getChecklist(id)
          if (!active) return
          setChecklist(data)
          setStep(data.currentStep)
          form1.reset(data.recebimento)
          form2.reset(data.veiculo)
          lastDraftKey.current = draftKey(data.currentStep, data)
        } else if (clientId) {
          // Cliente sem veículo (ou sem checklist): abre o rascunho com nome/contato já preenchidos.
          const client = await getClient(clientId)
          if (!active) return
          form1.reset({
            clientName: client.name,
            contact: client.phone || client.contact || '',
            observation: '',
          })
          form2.reset({ plate: '', brand: '', model: '', km: 0, fuelLevel: 'CHEIO' })
          setChecklist(null)
          setStep(1)
          lastDraftKey.current = ''
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Não foi possível carregar o checklist.')
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [id, clientId, getClient, getChecklist, form1, form2])

  async function saveStep(target: Step, exit: boolean, status?: ChecklistStatus) {
    setSaving(true)
    setError(null)
    try {
      const data = snapshot()
      const hasVehicleData = Boolean(
        data.veiculo.plate || data.veiculo.brand || data.veiculo.model || data.veiculo.km,
      )

      // Sempre cria o registro no primeiro salvamento, mesmo com campos em branco.
      let active = checklist
      let created = false
      if (!active) {
        active = await createChecklist({
          ...(clientId ? { clientId } : {
            newClient: {
              name: data.recebimento.clientName,
              contact: data.recebimento.contact,
              phone: data.recebimento.contact,
              observation: data.recebimento.observation,
            },
          }),
          recebimento: data.recebimento,
          ...(hasVehicleData ? { newVehicle: data.veiculo } : {}),
        })
        created = true
      }

      // Envia as duas etapas em toda transição (Próximo, Voltar, Salvar, Salvar e sair
      // e autosave) para que nada digitado seja perdido na troca de etapa.
      const patch: PatchChecklistInput = {
        recebimento: data.recebimento,
        ...(hasVehicleData || active.vehicleId ? { veiculo: data.veiculo } : {}),
        currentStep: target,
        ...(status ? { status } : {}),
      }
      const updated = await updateChecklist(active.id, patch)
      setChecklist(updated)
      setStep(target)
      form1.reset(updated.recebimento)
      form2.reset({ ...updated.veiculo, km: updated.veiculo.km ?? 0 })
      lastDraftKey.current = draftKey(target, updated)

      if (exit) {
        navigate('/app/clientes')
      } else if (created || !id) {
        navigate(`/app/checklist/${updated.id}`, { replace: true })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o checklist.')
    } finally {
      setSaving(false)
    }
  }

  // Salva automaticamente o que já foi digitado, sem exigir clique em "Próximo".
  const watched1 = useWatch({ control: form1.control })
  const watched2 = useWatch({ control: form2.control })
  const currentDraftKey = JSON.stringify({
    id: checklist?.id ?? '',
    step,
    recebimento: {
      clientName: watched1.clientName ?? '',
      contact: watched1.contact ?? '',
      observation: watched1.observation ?? '',
    },
    veiculo: {
      plate: watched2.plate ?? '',
      brand: watched2.brand ?? '',
      model: watched2.model ?? '',
      km: parseNumber(String(watched2.km ?? 0)),
      fuelLevel: watched2.fuelLevel ?? 'CHEIO',
    },
  })
  const saveStepRef = useRef(saveStep)
  saveStepRef.current = saveStep

  useEffect(() => {
    if (!checklist || loading || saving) return
    if (currentDraftKey === lastDraftKey.current) return
    const timer = window.setTimeout(() => {
      lastDraftKey.current = currentDraftKey
      void saveStepRef.current(step, false)
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [currentDraftKey, checklist?.id, loading, saving, step])

  const finish = async () => {
    if (!checklist) return
    setSaving(true)
    setError(null)
    try {
      const data = snapshot()
      const updated = await updateChecklist(checklist.id, {
        recebimento: data.recebimento,
        veiculo: data.veiculo,
        status: 'FINALIZADO',
        currentStep: 3,
      })
      setChecklist(updated)
      navigate('/app/clientes')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível finalizar o checklist.')
    } finally {
      setSaving(false)
    }
  }

  const step3Exit = async () => {
    if (!checklist) return
    setSaving(true)
    try {
      const data = snapshot()
      const updated = await updateChecklist(checklist.id, {
        recebimento: data.recebimento,
        veiculo: data.veiculo,
        currentStep: 3,
      })
      setChecklist(updated)
      navigate('/app/clientes')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Loading label="Carregando checklist..." />

  return (
    <div className="space-y-5 lg:space-y-7">
      <PageTitle
        eyebrow="Atendimento"
        title={id ? 'Checklist' : 'Novo checklist'}
        subtitle="Salve e continue quando quiser — clique nas etapas acima para ir a qualquer parte."
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {id ? `Checklist #${id.slice(0, 8)}` : 'Preencha as etapas abaixo.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {saving && <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-400">Salvando...</span>}
          {checklist && <Badge status={checklist.status} />}
          {checklist && (
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
              Status
              <select
                value={checklist.status}
                onChange={(event) => void saveStep(step, false, event.target.value as ChecklistStatus)}
                className="rounded-lg bg-white px-2 py-1.5 text-[11px] font-semibold text-graphite-900 outline-none ring-1 ring-zinc-200 dark:bg-white/10 dark:text-white dark:ring-white/10 dark:[&>option]:bg-graphite-900"
                aria-label="Alterar status do checklist"
              >
                {CHECKLIST_STATUSES.map((status) => (
                  <option key={status} value={status}>{statusLabel[status]}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-card px-4 py-5 shadow-lg shadow-black/5 ring-1 ring-black/5 dark:shadow-black/20 dark:ring-white/10 sm:px-6">
        <Stepper current={step} onStepClick={(target) => { if (target !== step) void saveStep(target as Step, false) }} />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/20">{error}</p>
      )}

      {step === 1 && (
        <Card className="space-y-5">
          <SectionTitle icon={ClipboardList} title="Recebimento" />
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void saveStep(2, false) }}>
            <Field label="Nome do Cliente" error={form1.formState.errors.clientName?.message}>
              <Input {...form1.register('clientName')} placeholder="Nome completo ou empresa" autoComplete="name" />
            </Field>
            <Field label="Contato" error={form1.formState.errors.contact?.message}>
              <Controller
                control={form1.control}
                name="contact"
                render={({ field }) => (
                  <MaskedInput
                    {...field}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(formatPhone(value))}
                    placeholder="(49) 99999-0000"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                )}
              />
            </Field>
            <Field label="Observação / Reclamação" error={form1.formState.errors.observation?.message}>
              <Textarea {...form1.register('observation')} placeholder="Descreva o problema relatado pelo cliente" />
            </Field>
            <div className="space-y-2 pt-1">
              <Button type="submit" className="w-full" disabled={saving}>
                Próximo <ArrowRight className="h-4 w-4" />
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="secondary" onClick={() => void saveStep(1, false)} disabled={saving}>
                  <Save className="h-3.5 w-3.5" /> Salvar
                </Button>
                <Button type="button" variant="ghost" className="text-zinc-600 hover:text-brand-500" onClick={() => void saveStep(1, true)} disabled={saving}>
                  <Save className="h-3.5 w-3.5" /> Salvar e sair
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-5">
          <SectionTitle icon={CarFront} title="Informações do Veículo" />
          <form className="space-y-4" noValidate onSubmit={(event) => {
            event.preventDefault()
            void saveStep(3, false, checklist?.status === 'EM_ESPERA' ? 'DESMONTAGEM' : undefined)
          }}>
            <Field label="Placa do Veículo" error={form2.formState.errors.plate?.message}>
              <Controller
                control={form2.control}
                name="plate"
                render={({ field }) => (
                  <MaskedInput
                    {...field}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(formatPlate(value))}
                    placeholder="ABC1D23"
                    className="font-mono uppercase"
                    autoCapitalize="characters"
                  />
                )}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Marca" error={form2.formState.errors.brand?.message}>
                <Input {...form2.register('brand')} placeholder="Honda" />
              </Field>
              <Field label="Modelo" error={form2.formState.errors.model?.message}>
                <Input {...form2.register('model')} placeholder="Civic" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Km" error={form2.formState.errors.km?.message}>
                <Controller
                  control={form2.control}
                  name="km"
                  render={({ field }) => (
                    <MaskedInput
                      {...field}
                      value={field.value ? formatKm(String(field.value)) : ''}
                      onChange={(value) => field.onChange(parseNumber(value))}
                      placeholder="45.000"
                      inputMode="numeric"
                    />
                  )}
                />
              </Field>
              <Field label="Nível de Combustível" error={form2.formState.errors.fuelLevel?.message}>
                <Select {...form2.register('fuelLevel')}>
                  {(Object.keys(fuelLabel) as FuelLevel[]).map((level) => (
                    <option key={level} value={level}>{fuelLabel[level]}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="grid gap-3 pt-1 min-[420px]:grid-cols-2">
              <Button type="button" variant="outline" onClick={() => void saveStep(1, false)} disabled={saving}>
                <ArrowLeft className="h-4 w-4" /> Voltar
              </Button>
              <Button type="submit" disabled={saving}>
                Próximo <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" onClick={() => void saveStep(2, false)} disabled={saving}>
                <Save className="h-3.5 w-3.5" /> Salvar
              </Button>
              <Button type="button" variant="ghost" className="text-zinc-600 hover:text-brand-500" onClick={() => void saveStep(2, true)} disabled={saving}>
                <Save className="h-3.5 w-3.5" /> Salvar e sair
              </Button>
            </div>
          </form>
        </Card>
      )}

      {step === 3 && (
        <>
          {!checklist ? (
            <Card className="space-y-3">
              <SectionTitle icon={Camera} title="Finalização" />
              <p className="text-sm text-zinc-600">
                Salve o checklist para liberar fotos e assinaturas. Você poderá voltar a qualquer etapa depois.
              </p>
              <Button onClick={() => void saveStep(3, false)} disabled={saving}>
                <Save className="h-4 w-4" /> Salvar e abrir finalização
              </Button>
            </Card>
          ) : (
            <div className="space-y-5">
              <Card className="space-y-4">
                <SectionTitle icon={Camera} title="Fotos dos 4 Cantos" />
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {PHOTO_CORNERS.map((corner) => (
                    <PhotoUpload
                      key={corner}
                      checklistId={checklist.id}
                      corner={corner}
                      placeholderSrc="/car-corner.svg"
                      photo={checklist.finalizacao.photos.find((photo) => photo.corner === corner)}
                      onUploaded={setChecklist}
                    />
                  ))}
                </div>
                <p className="text-xs text-zinc-500">
                  {checklist.finalizacao.photos.filter((p) => p.corner).length} de 4 fotos dos cantos enviadas
                </p>
              </Card>

              <ExtraPhotos
                checklistId={checklist.id}
                photos={checklist.finalizacao.photos}
                onUploaded={setChecklist}
              />

              <Card className="space-y-4">
                <SectionTitle icon={PenLine} title="Assinaturas" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <SignaturePad
                    title="Assinatura do cliente"
                    defaultName={checklist.recebimento.clientName}
                    existing={checklist.finalizacao.signatures.find((item) => item.kind === 'CLIENTE')}
                    onSave={(dataUrl, signerName) =>
                      saveSignature(checklist.id, 'CLIENTE', signerName, dataUrl).then(setChecklist)
                    }
                  />
                  <SignaturePad
                    title="Assinatura do responsável"
                    existing={checklist.finalizacao.signatures.find((item) => item.kind === 'RESPONSAVEL')}
                    onSave={(dataUrl, signerName) =>
                      saveSignature(checklist.id, 'RESPONSAVEL', signerName, dataUrl).then(setChecklist)
                    }
                  />
                </div>
              </Card>

              <div className="grid gap-3 min-[420px]:grid-cols-2">
                <Button type="button" variant="outline" onClick={() => void saveStep(2, false)} disabled={saving}>
                  <ArrowLeft className="h-4 w-4" /> Voltar
                </Button>
                <Button type="button" onClick={() => void finish()} disabled={saving}>
                  <CheckCircle2 className="h-4 w-4" /> Finalizar Checklist
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="secondary" onClick={() => void saveStep(3, false)} disabled={saving}>
                  <Save className="h-3.5 w-3.5" /> Salvar
                </Button>
                <Button type="button" variant="ghost" className="text-zinc-600 hover:text-brand-500 dark:text-zinc-300 dark:hover:text-brand-400" onClick={() => void step3Exit()} disabled={saving}>
                  <Save className="h-3.5 w-3.5" /> Salvar e sair
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {checklist && (
        <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
          Status atual: {statusLabel[checklist.status]} · alterações salvas automaticamente no servidor
        </p>
      )}
    </div>
  )
}

