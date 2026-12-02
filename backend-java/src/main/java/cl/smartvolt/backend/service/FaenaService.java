package cl.smartvolt.backend.service;

import cl.smartvolt.backend.model.Faena;
import cl.smartvolt.backend.repository.FaenaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class FaenaService {
    @Autowired
    private FaenaRepository faenaRepository;

    public Optional<Faena> obtenerFaena(String siteId) {
        return faenaRepository.findById(siteId);
    }

    public Faena guardarFaena(Faena faena) {
        return faenaRepository.save(faena);
    }

    public List<Faena> listarFaenas() {
        return faenaRepository.findAll();
    }
}
